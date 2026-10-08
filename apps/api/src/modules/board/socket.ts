import {
  ChatSend,
  JoinSession,
  StatePatch,
  StatePush,
  TokenMove,
  type ChatMessage,
  type ClientToServer,
  type ServerToClient,
} from '@scrollforge/shared'
import type { FastifyPluginAsync } from 'fastify'
import fp from 'fastify-plugin'
import { randomUUID } from 'node:crypto'
import { Server, type Socket } from 'socket.io'
import { ZodError } from 'zod'
import { AppError } from '../../lib/errors.js'
import { prisma } from '../../lib/prisma.js'
import { loadAccess } from '../campaigns/service.js'
import {
  assertBaseVersion,
  loadBoard,
  mutateBoard,
  rollDice,
  room,
  type BoardNamespace,
  type SocketData,
} from './service.js'

declare module 'fastify' {
  interface FastifyInstance {
    board: BoardNamespace
  }
}

type BoardSocket = Socket<ClientToServer, ServerToClient, Record<string, never>, SocketData>

/** Sessão em que o socket entrou; `write` também barra campanha somente leitura (RN-02). */
function joined(socket: BoardSocket, write = false) {
  const { sessionId, campaignId } = socket.data
  if (!sessionId || !campaignId) throw new AppError(400, 'Entre em uma sessão primeiro.', 'not_joined')
  if (write && socket.data.readOnly) {
    throw new AppError(422, 'Esta campanha está em modo somente leitura.', 'read_only')
  }
  return { ...socket.data, sessionId, campaignId }
}

function assertGM(data: SocketData) {
  if (!data.isGM) throw new AppError(403, 'Apenas o mestre pode alterar o tabuleiro.', 'forbidden')
}

/**
 * C11: namespace `/board` no mesmo servidor da API. Autoriza pelo mesmo JWT e pelas mesmas regras
 * de campanha; todo payload passa por Zod; toda escrita passa por `mutateBoard` (lock otimista).
 */
const boardSocket: FastifyPluginAsync = async (app) => {
  const io = new Server<ClientToServer, ServerToClient, Record<string, never>, SocketData>(app.server, { cors: { origin: process.env.CORS_ORIGIN?.split(',') ?? true } })
  const board: BoardNamespace = io.of('/board')
  app.decorate('board', board)
  app.addHook('preClose', async () => {
    io.disconnectSockets(true)
    board.disconnectSockets(true)
  })

  board.use(async (socket, next) => {
    const token = socket.handshake.auth?.token
    if (typeof token !== 'string') return next(new Error('missing_token'))
    try {
      const { sub } = app.jwt.verify<{ sub: string }>(token)
      const user = await prisma.user.findUnique({ where: { id: sub }, select: { username: true } })
      if (!user) return next(new Error('invalid_token'))
      socket.data = { userId: sub, username: user.username }
      next()
    } catch {
      next(new Error('invalid_token'))
    }
  })

  board.on('connection', (socket: BoardSocket) => {
    async function fail(err: unknown) {
      const e =
        err instanceof AppError
          ? err
          : err instanceof ZodError
            ? new AppError(422, 'Dados inválidos', 'validation_error')
            : (app.log.error(err), new AppError(500, 'Erro interno do servidor', 'internal_error'))
      socket.emit('error', { message: e.message, code: e.code })
      // C11: patch/push defasado recebe o estado atual para se ressincronizar.
      if (e.code === 'version_conflict' && socket.data.sessionId) {
        const { state, version } = await loadBoard(socket.data.sessionId)
        socket.emit('state:init', { state, version })
      }
    }
    // Payload chega como `unknown` de propósito: quem tipa é o Zod de cada handler.
    const on = (event: keyof ClientToServer, handler: (payload: unknown) => Promise<void>) =>
      socket.on(event, ((payload: unknown) => {
        handler(payload).catch((err) => fail(err).catch((e) => app.log.error(e)))
      }) as never)

    on('join_session', async (payload) => {
      const { sessionId } = JoinSession.parse(payload)
      const session = await prisma.session.findUnique({ where: { id: sessionId } })
      if (!session) throw new AppError(404, 'Sessão não encontrada.', 'not_found')
      const access = await loadAccess(session.campaignId, socket.data.userId)

      if (socket.data.sessionId) await socket.leave(room(socket.data.sessionId))
      Object.assign(socket.data, {
        sessionId,
        campaignId: session.campaignId,
        isGM: access.isOwner,
        readOnly: ['finished', 'archived'].includes(access.campaign.status),
      })
      await socket.join(room(sessionId))

      const { state, version } = await loadBoard(sessionId)
      socket.emit('state:init', { state, version })
    })

    // RF-T02: Mestre move qualquer token; jogador só o próprio.
    on('token:move', async (payload) => {
      const { tokenId, x, y } = TokenMove.parse(payload)
      const s = joined(socket, true)
      const snapshot = await mutateBoard(s.sessionId, s.campaignId, ({ state }) => {
        const token = state.tokens.find((t) => t.id === tokenId)
        if (!token) throw new AppError(404, 'Token não encontrado.', 'not_found')
        if (!s.isGM && token.ownerId !== s.userId) {
          throw new AppError(403, 'Você só pode mover o seu próprio token.', 'forbidden')
        }
        return { ...state, tokens: state.tokens.map((t) => (t.id === tokenId ? { ...t, x, y } : t)) }
      })
      // A sala inteira recebe, inclusive o emissor, para todos acompanharem a versão.
      board.to(room(s.sessionId)).emit('token:moved', { tokenId, x, y, movedBy: s.userId, version: snapshot!.version })
    })

    on('state:patch', async (payload) => {
      const { patch, baseVersion } = StatePatch.parse(payload)
      const s = joined(socket, true)
      assertGM(s)
      const snapshot = await mutateBoard(s.sessionId, s.campaignId, (current) => {
        assertBaseVersion(current, baseVersion)
        return { ...current.state, ...patch }
      })
      board.to(room(s.sessionId)).emit('state:patched', { patch, version: snapshot!.version, from: s.userId })
    })

    on('state:push', async (payload) => {
      const { state, baseVersion } = StatePush.parse(payload)
      const s = joined(socket, true)
      assertGM(s)
      const snapshot = await mutateBoard(s.sessionId, s.campaignId, (current) => {
        assertBaseVersion(current, baseVersion)
        return state
      })
      board.to(room(s.sessionId)).emit('state:synced', { ...snapshot!, fromUserId: s.userId })
    })

    // RF-T07: chat não é persistido. C16: rolagem calculada aqui.
    on('chat:send', async (payload) => {
      const input = ChatSend.parse(payload)
      const s = joined(socket)
      const message: ChatMessage = {
        id: randomUUID(),
        userId: s.userId,
        username: s.username,
        timestamp: new Date().toISOString(),
        ...(input.type === 'message'
          ? { type: 'message', text: input.text }
          : { type: 'roll', notation: input.notation, ...rollDice(input.notation) }),
      }
      board.to(room(s.sessionId)).emit('chat:receive', message)
    })
  })
}

export default fp(boardSocket, { name: 'board-socket', dependencies: ['auth'] })
