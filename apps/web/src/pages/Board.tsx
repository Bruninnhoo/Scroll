import type { Token } from '@scrollforge/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { campaignsApi, charactersApi, scenesApi, sessionsApi } from '../api/endpoints'
import type { Session } from '../api/types'
import { useUser } from '../auth'
import { BoardCanvas, type TokenInfo } from '../components/board/BoardCanvas'
import { BoardSidebar } from '../components/board/BoardSidebar'
import { DiceBar } from '../components/board/DiceBar'
import { TokenContextMenu } from '../components/board/TokenContextMenu'
import { Workbench } from '../components/board/Workbench'
import { useBoardSocket } from '../hooks/useBoardSocket'
import { useToast } from '../toast'

const loadingScreen = (
  <div className="board-loading">
    <div className="board-loading-rune">ᛟ</div>
    <p>Preparando o tabuleiro...</p>
  </div>
)

export function Board() {
  const { campaignId = '', sessionId = '' } = useParams()
  const user = useUser()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [menu, setMenu] = useState<{ token: Token; x: number; y: number } | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

  const sessionKey = ['campaign', campaignId, 'session', sessionId]
  const campaignQ = useQuery({ queryKey: ['campaign', campaignId], queryFn: () => campaignsApi.get(campaignId) })
  const sessionQ = useQuery({ queryKey: sessionKey, queryFn: () => sessionsApi.get(campaignId, sessionId) })
  const charactersQ = useQuery({
    queryKey: ['campaign', campaignId, 'characters'],
    queryFn: () => charactersApi.list(campaignId),
  })
  const importsQ = useQuery({
    queryKey: ['campaign', campaignId, 'imports'],
    queryFn: () => campaignsApi.imports(campaignId),
  })
  const scenesQ = useQuery({
    queryKey: [...sessionKey, 'scenes'],
    queryFn: () => scenesApi.list(campaignId, sessionId),
  })
  const { board, ready, syncing, connected, messages, actions, moveToken, sendChat } = useBoardSocket(
    campaignId,
    sessionId,
    user.id,
  )

  const campaign = campaignQ.data
  const session = sessionQ.data
  const characters = useMemo(() => charactersQ.data ?? [], [charactersQ.data])
  const imports = useMemo(() => importsQ.data ?? [], [importsQ.data])
  const scenes = useMemo(() => scenesQ.data ?? [], [scenesQ.data])
  const isOwner = campaign?.isOwner ?? false

  // C18: o estado guarda só chaves; as URLs assinadas vêm das listas que a API já devolve.
  const urls = useMemo(() => {
    const m = new Map<string, string>()
    const add = (key: string | null | undefined, url: string | null | undefined) => key && url && m.set(key, url)
    for (const c of characters) {
      add(c.token.thumbnailKey, c.token.thumbnailUrl)
      add(c.token.imageKey, c.token.imageUrl)
    }
    for (const { content } of imports) {
      if (!content) continue
      add(content.thumbnailKey, content.thumbnailUrl)
      if (content.contentType === 'creature') {
        add(content.token.thumbnailKey, content.token.thumbnailUrl)
        add(content.token.imageKey, content.token.imageUrl)
      }
      if (content.contentType === 'map') add(content.imageKey, content.imageUrl)
    }
    for (const s of scenes) {
      add(s.mapImageKey, s.mapImageUrl)
      for (const t of s.tokens) add(t.thumbnailKey, t.thumbnailUrl)
    }
    return m
  }, [characters, imports, scenes])
  const imageUrl = useCallback((key: string | null | undefined) => (key ? (urls.get(key) ?? null) : null), [urls])
  const mapUrl = imageUrl(board.mapImageKey)

  // RF-Se03: entrar no board de sessão ativa registra presença e garante o token do personagem.
  const joinedRef = useRef(false)
  useEffect(() => {
    if (session?.status !== 'active' || joinedRef.current) return
    joinedRef.current = true
    sessionsApi
      .join(campaignId, sessionId)
      .then((s) => queryClient.setQueryData<Session>(['campaign', campaignId, 'session', sessionId], s))
      .catch((err: unknown) => toast.error('Não foi possível entrar na sessão', errorMessage(err)))
  }, [session?.status, campaignId, sessionId, queryClient, toast])

  // RF-T10: o servidor garante os tokens de todos os personagens e avisa a sala.
  const start = useMutation({
    mutationFn: () => sessionsApi.start(campaignId, sessionId),
    onSuccess: (s) => {
      queryClient.setQueryData<Session>(sessionKey, s)
      queryClient.invalidateQueries({ queryKey: ['campaign', campaignId, 'sessions'] })
      toast.success('Sessão iniciada', 'A aventura começa!')
    },
    onError: (err) => toast.error('Não foi possível iniciar a sessão', errorMessage(err)),
  })

  const describe = useCallback(
    (t: Token): TokenInfo => {
      const char = t.type === 'player' ? characters.find((c) => c.id === t.id) : undefined
      return {
        name: char?.characterDisplayName ?? t.name,
        border: char?.token.borderColor || (t.type === 'player' ? 'var(--gold)' : 'var(--red, #c0392b)'),
        hp: char?.currentHp,
        maxHp: char?.maxHp,
      }
    },
    [characters],
  )
  // RF-T02: Mestre move qualquer token; jogador só o seu.
  const canDrag = useCallback((t: Token) => isOwner || t.ownerId === user.id, [isOwner, user.id])

  if (campaignQ.isPending || sessionQ.isPending) return loadingScreen
  if (!campaign || !session) {
    return (
      <div className="board-loading">
        <p>{errorMessage(campaignQ.error ?? sessionQ.error)}</p>
        <Link to={`/campaigns/${campaignId}`} className="btn btn-ghost btn-sm">
          ← Campanha
        </Link>
      </div>
    )
  }

  if (!ready) return loadingScreen

  const dot = !connected ? 'off' : syncing ? 'dirty' : 'on'

  return (
    <div className="board-layout">
      {menu && (
        <TokenContextMenu
          {...menu}
          onClose={closeMenu}
          onRemove={() => {
            void actions.removeToken(menu.token.id)
            closeMenu()
          }}
        />
      )}

      <div className="board-topbar">
        <div className="board-topbar-left">
          <Link to={`/campaigns/${campaignId}`} className="btn btn-ghost btn-sm">
            ← Campanha
          </Link>
          <div className="board-session-info">
            <span className="board-campaign-name">{campaign.name}</span>
            <span className="board-session-name">{session.title || `Sessão ${session.sessionNumber}`}</span>
          </div>
        </div>

        <div className="board-topbar-center" />

        <div className="board-topbar-right">
          {session.status === 'scheduled' &&
            (isOwner ? (
              <button className="btn btn-success btn-sm" onClick={() => start.mutate()} disabled={start.isPending}>
                {start.isPending ? '...' : '▶ Iniciar Sessão'}
              </button>
            ) : (
              <span className="board-prep-badge">Pré-sessão</span>
            ))}
          {session.status === 'ended' && <span className="board-prep-badge">Sessão encerrada</span>}
          <span
            className={`board-socket-dot board-socket-dot--${dot}`}
            title={{ off: 'Desconectado', dirty: 'Sincronizando alterações...', on: 'Conectado em tempo real' }[dot]}
          />
          {/* Cada escrita já é persistida pelo servidor (C11): sem botão "Salvar" nem autosave. */}
          {isOwner && syncing && <span className="board-autosave-badge board-autosave-saving">⟳ salvando...</span>}
        </div>
      </div>

      <div className="board-body">
        <BoardSidebar attendees={session.attendees} messages={messages} connected={connected} onSend={sendChat} />

        <BoardCanvas
          state={board}
          mapUrl={mapUrl}
          imageUrl={imageUrl}
          describe={describe}
          canDrag={canDrag}
          onMove={moveToken}
          onTokenMenu={isOwner ? (token, x, y) => setMenu({ token, x, y }) : undefined}
          emptyHint={isOwner}
        />

        <div className="board-sidebar-right">
          <div className="board-panel-title">Bancada</div>
          {isOwner ? (
            <Workbench
              campaignId={campaignId}
              sessionId={sessionId}
              board={board}
              mapUrl={mapUrl}
              actions={actions}
              scenes={scenes}
              imports={imports}
              characters={characters}
            />
          ) : (
            <p className="board-config-readonly">Apenas o mestre pode editar o tabuleiro.</p>
          )}
        </div>

        <DiceBar
          connected={connected}
          messages={messages}
          me={user.id}
          onRoll={(notation) => sendChat({ type: 'roll', notation })}
        />
      </div>
    </div>
  )
}
