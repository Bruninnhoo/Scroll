import {
  EMPTY_BOARD_STATE,
  type BoardAck,
  type BoardState,
  type ChatMessage,
  type ChatSend,
  type ClientToServer,
  type ServerToClient,
  type Token,
} from '@scrollforge/shared'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import type { z } from 'zod'
import { API_ORIGIN, ApiError, TOKEN_KEY, errorMessage } from '../api/client'
import { boardApi } from '../api/endpoints'
import { useToast } from '../toast'

/** Alteração do Mestre como função pura: aplicada otimista e reaplicável num rebase. */
export type Mutation = (state: BoardState) => BoardState
export type Snapshot = { state: BoardState; version: number }
type Pos = { x: number; y: number }
type Patch = Pick<Partial<BoardState>, 'mapImageKey' | 'grid'>

export type ServerEvent =
  | { type: 'init'; state: BoardState; version: number } // join, state:synced, ack de conflito, REST
  | { type: 'moved'; tokenId: string; x: number; y: number; version: number }
  | { type: 'added'; token: Token; version: number }
  | { type: 'removed'; tokenId: string; version: number }
  | { type: 'patched'; patch: Partial<BoardState>; version: number }

export const MAX_ATTEMPTS = 3
const ACK_TIMEOUT_MS = 8000

const placeToken = (s: BoardState, id: string, { x, y }: Pos): BoardState => ({
  ...s,
  tokens: s.tokens.map((t) => (t.id === id ? { ...t, x, y } : t)),
})
// Idempotentes: o eco do servidor pode chegar antes ou depois da aplicação otimista.
export const addToken = (token: Token): Mutation => (s) =>
  s.tokens.some((t) => t.id === token.id) ? s : { ...s, tokens: [...s.tokens, token] }
export const removeToken = (id: string): Mutation => (s) => ({ ...s, tokens: s.tokens.filter((t) => t.id !== id) })

/**
 * Aplica um evento do servidor ao estado confirmado (C11: o servidor é dono da `version`).
 * Snapshot inteiro mais velho não sobrescreve; eventos incrementais são idempotentes e só avançam a versão.
 */
export function receive(snap: Snapshot, e: ServerEvent): Snapshot {
  const version = Math.max(snap.version, e.version)
  switch (e.type) {
    case 'init':
      return e.version >= snap.version ? { state: e.state, version: e.version } : snap
    case 'moved':
      return { state: placeToken(snap.state, e.tokenId, e), version }
    case 'added':
      return { state: addToken(e.token)(snap.state), version }
    case 'removed':
      return { state: removeToken(e.tokenId)(snap.state), version }
    case 'patched':
      return { state: { ...snap.state, ...e.patch }, version }
  }
}

/** O que a tela mostra: confirmado + meus movimentos sem ack + alterações otimistas pendentes. */
export function view(snap: Snapshot, moves: Map<string, Pos>, pending: Iterable<Mutation>): BoardState {
  let state = snap.state
  for (const [id, pos] of moves) state = placeToken(state, id, pos)
  for (const fn of pending) state = fn(state)
  return state
}

/**
 * `state:push` com `baseVersion`; em `version_conflict` o ack traz o estado atual, que é adotado,
 * e a MESMA função é reaplicada sobre ele (até MAX_ATTEMPTS envios).
 */
export async function pushWithRebase(
  fn: Mutation,
  current: () => Snapshot,
  send: (state: BoardState, baseVersion: number) => Promise<BoardAck>,
  adopt: (snap: Snapshot) => void,
): Promise<BoardAck> {
  let res: BoardAck = { ok: false, error: 'Nenhuma tentativa.' }
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const base = current()
    res = await send(fn(base.state), base.version)
    if (res.ok || res.code !== 'version_conflict') return res
    if (res.state && res.version !== undefined) adopt({ state: res.state, version: res.version })
  }
  return { ...res, error: 'O tabuleiro mudou várias vezes seguidas. Tente de novo.' } as BoardAck
}

type BoardSocket = Socket<ServerToClient, ClientToServer>
type Local = { snap: Snapshot; moves: Map<string, Pos>; pending: Map<number, Mutation> }
let nextOpId = 0

/**
 * Tabuleiro em tempo real (C11, namespace `/board`). Substitui o autosave de 1,5 s + PUT do legado:
 * o servidor persiste cada escrita e responde cada emissão por ack (`BoardAck`).
 * Mestre: tokens via `token:add/remove`, mapa/grid via `state:patch` sem versão e troca de estado
 * inteiro (cena) via `state:push` com rebase. Sem socket, tudo cai no PUT com a mesma regra.
 */
export function useBoardSocket(campaignId: string, sessionId: string, me: string) {
  const toast = useToast()
  const socketRef = useRef<BoardSocket | null>(null)
  const localRef = useRef<Local>({ snap: { state: EMPTY_BOARD_STATE, version: -1 }, moves: new Map(), pending: new Map() })
  const [local, setLocal] = useState(localRef.current)
  const [connected, setConnected] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])

  const update = useCallback((fn: (l: Local) => Local) => {
    localRef.current = fn(localRef.current)
    setLocal(localRef.current)
  }, [])
  const onServer = useCallback((e: ServerEvent) => update((l) => ({ ...l, snap: receive(l.snap, e) })), [update])

  /** Emite com ack; desconexão/timeout viram `{ok:false}` para quem chamou tratar igual. */
  const emit = useCallback(
    async <E extends 'token:move' | 'token:add' | 'token:remove' | 'state:patch' | 'state:push' | 'chat:send'>(
      event: E,
      payload: Parameters<ClientToServer[E]>[0],
    ): Promise<BoardAck> => {
      const socket = socketRef.current
      if (!socket?.connected) return { ok: false, error: 'Sem conexão com o tabuleiro.', code: 'offline' }
      try {
        // Cast: o tipo de emitWithAck do socket.io não resolve bem eventos genéricos.
        return (await (socket.timeout(ACK_TIMEOUT_MS).emitWithAck as (e: string, p: unknown) => Promise<BoardAck>)(
          event,
          payload,
        )) as BoardAck
      } catch {
        return { ok: false, error: 'O servidor não respondeu.', code: 'timeout' }
      }
    },
    [],
  )

  /** Envio do estado inteiro: socket se conectado, senão PUT (que já avisa a sala). */
  const sendState = useCallback(
    async (state: BoardState, baseVersion: number): Promise<BoardAck> => {
      if (socketRef.current?.connected) return emit('state:push', { state, baseVersion })
      try {
        const snap = await boardApi.save(campaignId, sessionId, state, baseVersion)
        onServer({ type: 'init', ...snap }) // sem socket não há eco
        return { ok: true, version: snap.version }
      } catch (err) {
        if (!(err instanceof ApiError && err.code === 'version_conflict')) return { ok: false, error: errorMessage(err) }
        const snap = await boardApi.get(campaignId, sessionId)
        return { ok: false, error: err.message, code: err.code, state: snap.state, version: snap.version }
      }
    },
    [campaignId, sessionId, emit, onServer],
  )

  /** Aplica `fn` otimista até a escrita responder; erro → toast e a tela volta ao confirmado. */
  const write = useCallback(
    async (fn: Mutation, run: () => Promise<BoardAck>) => {
      const id = ++nextOpId
      update((l) => ({ ...l, pending: new Map(l.pending).set(id, fn) }))
      const res = await run()
      update((l) => {
        const pending = new Map(l.pending)
        pending.delete(id)
        return { ...l, pending }
      })
      if (!res.ok) toast.error('Alteração não aplicada', res.error)
    },
    [update, toast],
  )

  const replace = useCallback(
    (fn: Mutation) =>
      write(fn, () =>
        pushWithRebase(fn, () => localRef.current.snap, sendState, (snap) => onServer({ type: 'init', ...snap })),
      ),
    [write, sendState, onServer],
  )

  /** Operação granular no socket; sem socket, a mesma função vai no PUT do estado inteiro. */
  const granular = useCallback(
    (fn: Mutation, viaSocket: () => Promise<BoardAck>) => (socketRef.current?.connected ? write(fn, viaSocket) : replace(fn)),
    [write, replace],
  )

  useEffect(() => {
    const socket: BoardSocket = io(`${API_ORIGIN}/board`, { auth: { token: localStorage.getItem(TOKEN_KEY) } })
    socketRef.current = socket
    // Toda (re)conexão entra de novo na sala; a resposta é `state:init`.
    socket.on('connect', () => {
      setConnected(true)
      socket.emit('join_session', { sessionId }, (res) => {
        if (!res.ok) toast.error('Não foi possível entrar no tabuleiro', res.error)
      })
    })
    socket.on('disconnect', () => setConnected(false))
    socket.on('connect_error', (err) => {
      setConnected(false)
      if (err.message === 'missing_token' || err.message === 'invalid_token') {
        toast.error('Sessão expirada', 'Entre novamente para usar o tabuleiro em tempo real.')
      }
    })
    socket.on('state:init', (p) => onServer({ type: 'init', ...p }))
    socket.on('state:synced', (p) => onServer({ type: 'init', state: p.state, version: p.version }))
    socket.on('token:moved', (p) => onServer({ type: 'moved', ...p }))
    socket.on('token:added', (p) => onServer({ type: 'added', ...p }))
    socket.on('token:removed', (p) => onServer({ type: 'removed', ...p }))
    socket.on('state:patched', (p) => onServer({ type: 'patched', ...p }))
    socket.on('chat:receive', (msg) => setMessages((prev) => [...prev, msg]))
    socket.on('error', ({ message }) => toast.error('Tabuleiro', message)) // só emissões sem ack

    // C10: sempre 200. Garante o estado mesmo sem socket; snapshot mais velho não sobrescreve.
    boardApi
      .get(campaignId, sessionId)
      .then((snap) => onServer({ type: 'init', ...snap }))
      .catch((err: unknown) => toast.error('Não foi possível carregar o tabuleiro', errorMessage(err)))

    return () => {
      socket.disconnect()
      socketRef.current = null
      setConnected(false)
    }
  }, [campaignId, sessionId, onServer, toast])

  const actions = useMemo(
    () => ({
      addToken: (token: Token) => granular(addToken(token), () => emit('token:add', { token })),
      removeToken: (tokenId: string) => granular(removeToken(tokenId), () => emit('token:remove', { tokenId })),
      // Mapa/grid sem `baseVersion`: não conflitam com movimentos.
      patch: (patch: Patch) => granular((s) => ({ ...s, ...patch }), () => emit('state:patch', { patch })),
      replace,
    }),
    [granular, emit, replace],
  )

  /**
   * RF-T03: intermediários (throttle no canvas) vão sem esperar; o final fica como override local
   * até o ack — o eco `token:moved` chega antes dele e já atualiza o confirmado.
   */
  const moveToken = useCallback(
    (tokenId: string, x: number, y: number, final: boolean) => {
      if (!socketRef.current?.connected) return
      if (!final) return void emit('token:move', { tokenId, x, y })
      update((l) => ({ ...l, moves: new Map(l.moves).set(tokenId, { x, y }) }))
      void emit('token:move', { tokenId, x, y }).then((res) => {
        update((l) => {
          const mine = l.moves.get(tokenId)
          if (mine?.x !== x || mine.y !== y) return l // já há um movimento mais novo
          const moves = new Map(l.moves)
          moves.delete(tokenId)
          return { ...l, moves }
        })
        if (!res.ok) toast.error('Movimento recusado', res.error)
      })
    },
    [emit, update, toast],
  )

  const sendChat = useCallback(
    (payload: z.infer<typeof ChatSend>) =>
      void emit('chat:send', payload).then((res) => !res.ok && toast.error('Mensagem não enviada', res.error)),
    [emit, toast],
  )

  const board = useMemo(() => view(local.snap, local.moves, local.pending.values()), [local])
  return {
    board,
    ready: local.snap.version >= 0,
    syncing: local.pending.size > 0,
    connected,
    messages,
    actions,
    moveToken,
    sendChat,
  }
}

export type BoardActions = ReturnType<typeof useBoardSocket>['actions']
