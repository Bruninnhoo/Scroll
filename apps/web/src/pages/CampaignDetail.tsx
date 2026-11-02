import type { ContentType } from '@scrollforge/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { campaignsApi, charactersApi, sessionsApi } from '../api/endpoints'
import type { Campaign, CampaignCharacter, CampaignImport, Session } from '../api/types'
import { seatsLabel } from '../components/campaign/CampaignCard'
import { Avatar, CampaignHeader, Facepile } from '../components/campaign/CampaignHero'
import { AddCharModal } from '../components/campaign/CharacterModals'
import { CharactersSection, NoCharacter } from '../components/campaign/CharactersSection'
import { ImportFromLibrary } from '../components/campaign/ImportFromLibrary'
import { InventoryPanel } from '../components/campaign/InventoryPanel'
import { JournalPanel } from '../components/campaign/JournalPanel'
import { MyCharacterTab } from '../components/campaign/MyCharacterTab'
import { SessionsSection } from '../components/campaign/SessionsSection'
import { TypedImportsTab } from '../components/campaign/TypedImportsTab'
import { IconArrowRight, IconClaw, IconSpell, IconSword, IconCalendar, IconEdit, IconGrid, IconInfo, IconLibrary, IconLogout, IconMap, IconTrash, IconUsers } from '../components/Icons'
import { Modal } from '../components/Modal'
import { MoreMenu } from '../components/MoreMenu'
import { markRecent } from '../recent'
import { useToast } from '../toast'

type GmSection = 'geral' | 'jogadores' | 'sessoes' | 'bestiario' | 'arsenal' | 'grimorio' | 'mapas' | 'biblioteca'
type PlayerSection = 'ficha' | 'inventario' | 'diario'

const TYPED: { section: GmSection; label: string; type: ContentType; icon: ReactNode }[] = [
  { section: 'bestiario', label: 'Bestiário', type: 'creature', icon: <IconClaw /> },
  { section: 'arsenal', label: 'Arsenal', type: 'item', icon: <IconSword /> },
  { section: 'grimorio', label: 'Grimório', type: 'spell', icon: <IconSpell /> },
  { section: 'mapas', label: 'Mapas', type: 'map', icon: <IconMap /> },
]

const GM_SECTIONS: GmSection[] = ['geral', 'jogadores', 'sessoes', 'bestiario', 'arsenal', 'grimorio', 'mapas', 'biblioteca']
const PLAYER_SECTIONS: { section: PlayerSection; label: string }[] = [
  { section: 'ficha', label: 'Ficha' },
  { section: 'inventario', label: 'Inventário' },
  { section: 'diario', label: 'Diário' },
]

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Faixa "ao vivo": sessão em andamento, próxima agendada ou convite para agendar. Visível em qualquer seção. */
function LivePanel({ campaign, readOnly, sessions }: { campaign: Campaign; readOnly: boolean; sessions: Session[] | undefined }) {
  if (readOnly) {
    return (
      <div className="camp-live camp-live-readonly" role="status">
        <IconInfo />
        <span>{campaign.status === 'finished' ? 'Campanha finalizada: o conteúdo é somente leitura.' : 'Campanha arquivada: o conteúdo é somente leitura.'}</span>
      </div>
    )
  }
  if (!sessions) return <div className="camp-live camp-live-skeleton" aria-hidden />

  const active = sessions.find((s) => s.status === 'active')
  const next = sessions
    .filter((s) => s.status === 'scheduled')
    .sort((a, b) => (a.scheduledAt ? Date.parse(a.scheduledAt) : Infinity) - (b.scheduledAt ? Date.parse(b.scheduledAt) : Infinity))[0]
  const board = (s: Session) => `/campaigns/${campaign.id}/sessions/${s.id}/board`

  if (active) {
    return (
      <div className="camp-live camp-live-active">
        <span className="camp-live-dot" aria-hidden />
        <div className="camp-live-text">
          <strong>Sessão {active.sessionNumber} em andamento</strong>
          <span>
            {active.title ?? 'Sem título'}
            {active.attendeeCount > 0 && ` · ${active.attendeeCount} ${active.attendeeCount === 1 ? 'presente' : 'presentes'}`}
          </span>
        </div>
        <Link to={board(active)} className="btn btn-primary">
          <IconGrid /> Abrir tabuleiro
        </Link>
      </div>
    )
  }
  if (next) {
    return (
      <div className="camp-live">
        <span className="camp-live-icon">
          <IconCalendar />
        </span>
        <div className="camp-live-text">
          <strong>
            {next.scheduledAt ? `Sessão ${next.sessionNumber}: ${fmtDate(next.scheduledAt)}` : `Sessão ${next.sessionNumber} ainda sem dia`}
          </strong>
          <span>{next.title ?? 'Sem título'}</span>
        </div>
        {campaign.isOwner && (
          <div className="camp-live-actions">
            {!next.scheduledAt && (
              <Link to={`/campaigns/${campaign.id}/sessoes`} className="btn btn-ghost">
                Marcar dia
              </Link>
            )}
            <Link to={board(next)} className="btn btn-secondary">
              <IconMap /> Preparar mapa
            </Link>
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="camp-live">
      <span className="camp-live-icon">
        <IconCalendar />
      </span>
      <div className="camp-live-text">
        <strong>Nenhuma sessão agendada</strong>
        <span>{campaign.isOwner ? 'Agende a próxima para a mesa se organizar.' : 'O Mestre ainda não agendou a próxima sessão.'}</span>
      </div>
      {campaign.isOwner && campaign.status !== 'on_hiatus' && (
        <Link to={`/campaigns/${campaign.id}/sessoes`} className="btn btn-secondary">
          Agendar sessão
        </Link>
      )}
    </div>
  )
}

/** Visão geral do Mestre: a mesa da próxima sessão (quem joga, com que ficha, em que mapa) e o que aconteceu da última vez. */
function Overview({ campaign, imports, sessions, characters }: { campaign: Campaign; imports: CampaignImport[]; sessions: Session[] | undefined; characters: CampaignCharacter[] }) {
  const base = `/campaigns/${campaign.id}`
  const players = (campaign.members ?? []).filter((m) => m.role === 'player')
  const charByOwner = new Map(characters.map((c) => [c.ownerId, c]))
  const free = campaign.maxPlayers != null ? Math.max(0, campaign.maxPlayers - players.length) : 0
  const maps = imports.filter((i) => i.contentType === 'map')
  const last = sessions?.filter((s) => s.status === 'ended').sort((a, b) => b.sessionNumber - a.sessionNumber)[0]

  return (
    <div className="camp-overview">
      {campaign.description && <p className="camp-overview-desc">{campaign.description}</p>}

      <section className="camp-ov-block" aria-labelledby="camp-ov-table">
        <header className="camp-ov-head">
          <h2 id="camp-ov-table">À mesa</h2>
          <span>{seatsLabel(players.length, campaign.maxPlayers)}</span>
        </header>
        {players.length === 0 && free === 0 ? (
          <p className="camp-ov-empty">Ninguém na mesa ainda. Passe o código da mesa para os jogadores entrarem.</p>
        ) : (
          <ul className="camp-seats">
            {players.map((m) => {
              const ch = charByOwner.get(m.id)
              return (
                <li key={m.id} className="camp-seat">
                  <span className="camp-seat-portrait">
                    {ch?.portraitUrl ? <img src={ch.portraitUrl} alt="" /> : <Avatar url={m.avatarUrl} name={m.username} />}
                  </span>
                  <span className="camp-seat-body">
                    <strong>{ch ? ch.characterDisplayName : 'Sem ficha'}</strong>
                    <span>
                      {m.username}
                      {ch?.maxHp != null && ` · PV ${ch.currentHp ?? ch.maxHp}/${ch.maxHp}`}
                    </span>
                  </span>
                </li>
              )
            })}
            {Array.from({ length: Math.min(free, 4) }, (_, i) => (
              <li key={`free-${i}`} className="camp-seat is-free">
                <span className="camp-seat-portrait">+</span>
                <span className="camp-seat-body">
                  <strong>Cadeira livre</strong>
                  <span>Passe o código da mesa</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        <Link to={`${base}/jogadores`} className="camp-ov-link">
          Fichas e jogadores <IconArrowRight />
        </Link>
      </section>

      <section className="camp-ov-block" aria-labelledby="camp-ov-maps">
        <header className="camp-ov-head">
          <h2 id="camp-ov-maps">Mapas prontos</h2>
          {maps.length > 0 && <span>{maps.length}</span>}
        </header>
        {maps.length > 0 ? (
          <ul className="camp-maps">
            {maps.slice(0, 4).map((m) => (
              <li key={m.id}>
                <Link to={`${base}/mapas`} className="camp-map">
                  {m.thumbnailUrl || m.imageUrl ? <img src={m.thumbnailUrl ?? m.imageUrl ?? ''} alt="" /> : <IconMap />}
                  <span>{m.customName ?? m.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="camp-ov-empty">
            Nenhum mapa ainda. <Link to={`${base}/biblioteca`}>Importar da biblioteca</Link>
          </p>
        )}
      </section>

      {last?.summary && (
        <section className="camp-ov-block camp-ov-recap" aria-labelledby="camp-ov-recap">
          <header className="camp-ov-head">
            <h2 id="camp-ov-recap">Da última vez</h2>
            <span>Sessão {last.sessionNumber}</span>
          </header>
          <p>{last.summary}</p>
        </section>
      )}
    </div>
  )
}

/** Painel da mesa para o jogador: Mestre, jogadores, lotação. */
function TablePanel({ campaign }: { campaign: Campaign }) {
  const players = (campaign.members ?? []).filter((m) => m.role === 'player')
  return (
    <aside className="camp-table" aria-label="A mesa">
      {campaign.owner && (
        <div className="camp-table-gm">
          <span className="gm-badge-avatar">
            <Avatar url={campaign.owner.avatarUrl} name={campaign.owner.username} />
          </span>
          <span className="gm-badge-label">
            Mestrada por <strong>{campaign.owner.username}</strong>
          </span>
        </div>
      )}
      <Facepile members={players} maxPlayers={campaign.maxPlayers} />
      {players.length > 0 && (
        <ul className="camp-table-list">
          {players.map((m) => (
            <li key={m.id}>
              <span className="facepile-avatar">
                <Avatar url={m.avatarUrl} name={m.username} />
              </span>
              {m.username}
            </li>
          ))}
        </ul>
      )}
      {campaign.description && <p className="camp-table-desc">{campaign.description}</p>}
    </aside>
  )
}

/** Hub da campanha. Mestre: menu lateral de gestão. Jogador: ficha em primeiro plano. */
export function CampaignDetail() {
  const { id = '', section } = useParams()
  useEffect(() => markRecent('campaign', id), [id])
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [showAddChar, setShowAddChar] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteLibrary, setDeleteLibrary] = useState(false)

  const campaignQuery = useQuery({ queryKey: ['campaign', id], queryFn: () => campaignsApi.get(id) })
  const characters = useQuery({ queryKey: ['campaign', id, 'characters'], queryFn: () => charactersApi.list(id) })
  const importsQuery = useQuery({ queryKey: ['campaign', id, 'imports'], queryFn: () => campaignsApi.imports(id) })
  const sessions = useQuery({ queryKey: ['campaign', id, 'sessions'], queryFn: () => sessionsApi.list(id) })

  useEffect(() => {
    if (!campaignQuery.isError) return
    toast.error('Erro', errorMessage(campaignQuery.error))
    navigate('/campaigns')
  }, [campaignQuery.isError, campaignQuery.error, toast, navigate])

  const remove = useMutation({
    mutationFn: () => campaignsApi.remove(id, deleteLibrary),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['campaigns'] })
      toast.success('Campanha excluída', 'A campanha foi removida.')
      navigate('/campaigns')
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })
  const leave = useMutation({
    mutationFn: () => campaignsApi.leave(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['campaigns'] })
      toast.success('Você saiu', `Saiu de "${campaignQuery.data?.name}".`)
      navigate('/campaigns')
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  const campaign = campaignQuery.data
  if (!campaign) {
    return (
      <div className="chars-page">
        <div className="container camp-shell">
          <div className="camp-head camp-head-skeleton">
            <div className="skeleton-banner" />
          </div>
          <div className="camp-live camp-live-skeleton" />
        </div>
      </div>
    )
  }

  const { isOwner } = campaign
  // RN-02: finalizada/arquivada é somente leitura (a API também barra).
  const readOnly = campaign.status === 'finished' || campaign.status === 'archived'
  const imports = importsQuery.data ?? []
  const charList = characters.data ?? []
  const myChar = charList.find((c) => c.isMine)
  const base = `/campaigns/${id}`

  // Seção pela URL; inválida ou ausente cai na inicial do papel.
  const gmSection = GM_SECTIONS.includes(section as GmSection) ? (section as GmSection) : null
  const playerSection = PLAYER_SECTIONS.some((p) => p.section === section) ? (section as PlayerSection) : null
  if (isOwner && !gmSection) return <Navigate to={`${base}/geral`} replace />
  if (!isOwner && !playerSection) return <Navigate to={`${base}/ficha`} replace />

  const closeDelete = () => {
    setConfirmDelete(false)
    setDeleteLibrary(false)
  }

  const actions = isOwner ? (
    <>
      <Link to={`${base}/edit`} className="btn btn-secondary btn-sm">
        <IconEdit /> Editar
      </Link>
      <MoreMenu label="Mais ações da campanha">
        <button type="button" className="more-menu-item danger" onClick={() => setConfirmDelete(true)}>
          <IconTrash /> Excluir campanha
        </button>
      </MoreMenu>
    </>
  ) : (
    <button className="btn btn-danger btn-sm" onClick={() => leave.mutate()} disabled={leave.isPending}>
      <IconLogout /> {leave.isPending ? 'Saindo…' : 'Sair'}
    </button>
  )

  const countOf = (type: ContentType) => imports.filter((i) => i.contentType === type).length
  const libraryCount = new Set(imports.map((i) => i.libraryId).filter(Boolean)).size
  const nav: { section: GmSection; label: string; icon: ReactNode; count?: number }[] = [
    { section: 'geral', label: 'Visão geral', icon: <IconGrid /> },
    { section: 'jogadores', label: 'Jogadores', icon: <IconUsers />, count: charList.length },
    { section: 'sessoes', label: 'Sessões', icon: <IconCalendar />, count: sessions.data?.length },
    ...TYPED.map((t) => ({ section: t.section, label: t.label, icon: t.icon, count: countOf(t.type) })),
    { section: 'biblioteca', label: 'Biblioteca', icon: <IconLibrary />, count: libraryCount },
  ]
  const typed = TYPED.find((t) => t.section === gmSection)

  return (
    <div className="chars-page">
      <div className="container camp-shell">
        <CampaignHeader campaign={campaign} actions={actions} />
        <LivePanel campaign={campaign} readOnly={readOnly} sessions={sessions.data} />

        {isOwner ? (
          <div className="camp-body">
            <nav className="camp-nav" aria-label="Seções da campanha">
              {nav.map((n) => (
                <Link key={n.section} to={`${base}/${n.section}`} className="camp-nav-item" aria-current={gmSection === n.section ? 'page' : undefined}>
                  {n.icon}
                  <span>{n.label}</span>
                  {n.count != null && n.count > 0 && <span className="camp-nav-count">{n.count}</span>}
                </Link>
              ))}
            </nav>
            <main key={gmSection} className="camp-content">
              {gmSection === 'geral' && <Overview campaign={campaign} imports={imports} sessions={sessions.data} characters={charList} />}
              {gmSection === 'jogadores' && (
                <CharactersSection campaign={campaign} characters={charList} imports={imports} loading={characters.isPending} readOnly={readOnly} onAdd={() => setShowAddChar(true)} />
              )}
              {gmSection === 'sessoes' && <SessionsSection campaign={campaign} readOnly={readOnly} />}
              {typed && <TypedImportsTab key={typed.type} campaignId={id} imports={imports} contentType={typed.type} label={typed.label} readOnly={readOnly} />}
              {gmSection === 'biblioteca' && <ImportFromLibrary campaignId={id} imports={imports} readOnly={readOnly} />}
            </main>
          </div>
        ) : (
          <div className="camp-body camp-body-player">
            <main className="camp-content">
              <div className="tabs camp-tabs" role="tablist" aria-label="Meu personagem">
                {PLAYER_SECTIONS.map((p) => (
                  <Link key={p.section} to={`${base}/${p.section}`} role="tab" className="tab" aria-selected={playerSection === p.section}>
                    {p.label}
                  </Link>
                ))}
              </div>
              <div key={playerSection} className="camp-content-panel">
                {characters.isPending ? (
                  <div className="skeleton-line skeleton-line-lg" />
                ) : !myChar ? (
                  <NoCharacter readOnly={readOnly} onAdd={() => setShowAddChar(true)} />
                ) : playerSection === 'ficha' ? (
                  <MyCharacterTab character={myChar} />
                ) : playerSection === 'inventario' ? (
                  <InventoryPanel campaignId={id} characterId={myChar.id} imports={imports} isGm={false} readOnly={readOnly} />
                ) : (
                  <JournalPanel campaignId={id} characterId={myChar.id} canWrite={!readOnly} />
                )}
              </div>
            </main>
            <TablePanel campaign={campaign} />
          </div>
        )}
      </div>

      {showAddChar && <AddCharModal campaignId={id} onClose={() => setShowAddChar(false)} />}

      {confirmDelete && (
        <Modal onClose={closeDelete} className="confirm-modal-backdrop">
          <div className="confirm-modal">
            <h3 className="confirm-modal-title">Excluir campanha?</h3>
            <p className="confirm-modal-body">Esta ação é permanente. Membros, sessões e conteúdo importado serão removidos.</p>
            <label className="confirm-modal-check">
              <input type="checkbox" checked={deleteLibrary} onChange={(e) => setDeleteLibrary(e.target.checked)} />
              Apagar também a biblioteca vinculada a esta campanha
            </label>
            <div className="confirm-modal-actions">
              <button className="btn btn-ghost btn-sm" onClick={closeDelete} disabled={remove.isPending}>
                Cancelar
              </button>
              <button className="btn btn-danger btn-sm" onClick={() => remove.mutate()} disabled={remove.isPending}>
                {remove.isPending ? 'Excluindo…' : 'Excluir campanha'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
