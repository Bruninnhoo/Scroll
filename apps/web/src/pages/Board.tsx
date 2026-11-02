import type { Token } from '@scrollforge/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { campaignsApi, charactersApi, scenesApi, sessionsApi } from '../api/endpoints'
import type { Session } from '../api/types'
import { useUser } from '../auth'
import { BoardCanvas, type TokenInfo } from '../components/board/BoardCanvas'
import { ChatBubbles, ChatPanel } from '../components/board/ChatPanel'
import { DiceBar } from '../components/board/DiceBar'
import { TokenContextMenu } from '../components/board/TokenContextMenu'
import { Workbench, type WorkbenchSection } from '../components/board/Workbench'
import { IconArrowRight, IconChat, IconClaw, IconGrid, IconImage, IconMap, IconPlay, IconUsers } from '../components/Icons'
import { LoadingScreen } from '../components/Layout'
import { useBoardSocket } from '../hooks/useBoardSocket'
import { useToast } from '../toast'

type Panel = 'chat' | WorkbenchSection

const PANELS: { id: Panel; label: string; icon: JSX.Element; gmOnly: boolean }[] = [
  { id: 'chat', label: 'Chat da mesa', icon: <IconChat />, gmOnly: false },
  { id: 'scenes', label: 'Cenas', icon: <IconImage />, gmOnly: true },
  { id: 'maps', label: 'Mapas', icon: <IconMap />, gmOnly: true },
  { id: 'creatures', label: 'Bestiário', icon: <IconClaw />, gmOnly: true },
  { id: 'characters', label: 'Fichas dos jogadores', icon: <IconUsers />, gmOnly: true },
]

const MAX_FACES = 5
const GRID_OPACITY_KEY = 'scrollforge_grid_opacity'

/** Opacidade da grade é preferência de quem olha (mapa claro pede mais, escuro pede menos). */
function loadGridOpacity() {
  try {
    const v = Number(localStorage.getItem(GRID_OPACITY_KEY))
    return v > 0 && v <= 1 ? v : 0.45
  } catch {
    return 0.45
  }
}

export function Board() {
  const { campaignId = '', sessionId = '' } = useParams()
  const user = useUser()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [menu, setMenu] = useState<{ token: Token; x: number; y: number } | null>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [gridOpacity, setGridOpacity] = useState(loadGridOpacity)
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
        border: char?.token.borderColor || (t.type === 'player' ? 'var(--primary)' : 'var(--danger)'),
        hp: char?.currentHp,
        maxHp: char?.maxHp,
      }
    },
    [characters],
  )
  // RF-T02: Mestre move qualquer token; jogador só o seu.
  const canDrag = useCallback((t: Token) => isOwner || t.ownerId === user.id, [isOwner, user.id])

  // Mensagens que chegaram com a gaveta do chat fechada viram contador no trilho.
  const seenRef = useRef(0)
  if (panel === 'chat') seenRef.current = messages.length
  const unread = panel === 'chat' ? 0 : messages.length - seenRef.current

  useEffect(() => {
    if (!panel) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPanel(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel])

  if (campaignQ.isPending || sessionQ.isPending || (campaign && session && !ready)) {
    return <LoadingScreen label="Preparando o tabuleiro..." />
  }
  if (!campaign || !session) {
    return (
      <div className="board-error">
        <p>{errorMessage(campaignQ.error ?? sessionQ.error)}</p>
        <Link to={`/campaigns/${campaignId}`} className="btn btn-secondary btn-sm">
          Voltar à campanha
        </Link>
      </div>
    )
  }

  const live = !connected ? 'off' : syncing ? 'dirty' : 'on'
  // "Ao vivo" só com a sessão em andamento; antes disso a conexão é só "Conectado".
  const liveLabel = { off: 'Offline', dirty: 'Sincronizando', on: session.status === 'active' ? 'Ao vivo' : 'Conectado' }[live]
  const changeGridOpacity = (v: number) => {
    setGridOpacity(v)
    try {
      localStorage.setItem(GRID_OPACITY_KEY, String(v))
    } catch {
      // sem armazenamento: vale só nesta visita
    }
  }
  const toggle = (id: Panel) => setPanel((p) => (p === id ? null : id))
  const rail = PANELS.filter((p) => isOwner || !p.gmOnly)
  const current = PANELS.find((p) => p.id === panel) ?? null
  const faces = session.attendees.slice(0, MAX_FACES)

  return (
    <div className="board">
      <BoardCanvas
        state={board}
        gridOpacity={gridOpacity}
        mapUrl={mapUrl}
        imageUrl={imageUrl}
        describe={describe}
        canDrag={canDrag}
        onMove={moveToken}
        onTokenMenu={isOwner ? (token, x, y) => setMenu({ token, x, y }) : undefined}
        onPickMap={isOwner ? () => setPanel('maps') : undefined}
      />

      <header className="board-hud">
        <div className="board-session board-glass">
          <Link
            to={`/campaigns/${campaignId}`}
            className="board-icon-btn board-session-back"
            title="Voltar à campanha"
            aria-label="Voltar à campanha"
          >
            <IconArrowRight />
          </Link>
          <div className="board-session-text">
            <span className="board-session-campaign">{campaign.name}</span>
            <span className="board-session-title">{session.title || `Sessão ${session.sessionNumber}`}</span>
          </div>
        </div>

        <div className="board-hud-right board-glass">
          {faces.length > 0 && (
            <div className="board-crew" aria-label="Participantes">
              {faces.map((a) =>
                a.avatarUrl ? (
                  <img
                    key={a.id}
                    src={a.avatarUrl}
                    alt={a.username}
                    title={a.isGm ? `${a.username} · Mestre` : a.username}
                    className={`board-crew-avatar${a.isGm ? ' board-crew-avatar--gm' : ''}`}
                  />
                ) : (
                  <span
                    key={a.id}
                    title={a.isGm ? `${a.username} · Mestre` : a.username}
                    className={`board-crew-avatar${a.isGm ? ' board-crew-avatar--gm' : ''}`}
                  >
                    {a.username[0]?.toUpperCase() ?? '?'}
                  </span>
                ),
              )}
              {session.attendees.length > MAX_FACES && (
                <span className="board-crew-avatar board-crew-avatar--more">+{session.attendees.length - MAX_FACES}</span>
              )}
            </div>
          )}
          <span className={`board-live board-live--${live}`} title={liveLabel} role="status">
            <span>{liveLabel}</span>
          </span>
          {session.status === 'scheduled' &&
            (isOwner ? (
              <button className="btn btn-primary btn-sm" onClick={() => start.mutate()} disabled={start.isPending}>
                <IconPlay />
                {start.isPending ? 'Iniciando...' : 'Iniciar sessão'}
              </button>
            ) : (
              <span className="board-chip board-chip--accent">Pré-sessão</span>
            ))}
          {session.status === 'ended' && <span className="board-chip">Encerrada</span>}
        </div>
      </header>

      <nav className="board-rail board-glass" aria-label="Painéis do tabuleiro">
        {rail.map((p) => (
          <button
            key={p.id}
            type="button"
            className="board-rail-btn"
            aria-pressed={panel === p.id}
            data-label={p.label}
            aria-label={p.label}
            onClick={() => toggle(p.id)}
          >
            {p.icon}
            {p.id === 'chat' && unread > 0 && <span className="board-rail-badge">{unread > 9 ? '9+' : unread}</span>}
          </button>
        ))}
      </nav>

      {current && (
        <section className="board-drawer board-glass" aria-label={current.label} key={current.id}>
          {current.id === 'chat' ? (
            <ChatPanel
              attendees={session.attendees}
              messages={messages}
              connected={connected}
              onSend={sendChat}
              onClose={() => setPanel(null)}
            />
          ) : (
            <Workbench
              section={current.id}
              title={current.label}
              icon={current.icon}
              campaignId={campaignId}
              sessionId={sessionId}
              board={board}
              mapUrl={mapUrl}
              actions={actions}
              scenes={scenes}
              imports={imports}
              characters={characters}
              onClose={() => setPanel(null)}
            />
          )}
        </section>
      )}

      {session.status === 'scheduled' && (
        <p className="board-presession board-glass" role="status">
          {isOwner
            ? 'Sessão ainda não iniciada. Prepare mapa e tokens e clique em Iniciar sessão quando a mesa estiver pronta.'
            : 'A sessão ainda não começou. O Mestre está preparando a mesa.'}
        </p>
      )}

      {mapUrl && board.grid.visible && board.grid.type !== 'none' && (
        <label className="board-grid-ctl board-glass">
          <IconGrid />
          <span>Grade</span>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={gridOpacity}
            onChange={(e) => changeGridOpacity(Number(e.target.value))}
            aria-label="Opacidade da grade"
          />
        </label>
      )}

      {panel !== 'chat' && <ChatBubbles messages={messages} />}

      <DiceBar
        connected={connected}
        messages={messages}
        me={user.id}
        onRoll={(notation) => sendChat({ type: 'roll', notation })}
      />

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
    </div>
  )
}
