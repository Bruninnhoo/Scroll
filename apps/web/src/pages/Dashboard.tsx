import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { campaignsApi, templatesApi } from '../api/endpoints'
import type { Campaign, CharacterTemplate } from '../api/types'
import { initials } from '../components/characters/initials'
import { Avatar, nextSessionLabel, seatsLabel } from '../components/campaign/CampaignCard'
import { IconArrowRight, IconGrid, IconJoin, IconPlus, IconSheet, IconUsers } from '../components/Icons'
import { recentIndex } from '../recent'

const STATUS_LABEL: Record<Campaign['status'], string> = {
  active: 'Ativa',
  on_hiatus: 'Em hiato',
  finished: 'Finalizada',
  archived: 'Arquivada',
}

const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31536e6],
  ['month', 2592e6],
  ['week', 6048e5],
  ['day', 864e5],
  ['hour', 36e5],
  ['minute', 6e4],
]
function timeAgo(ms: number) {
  const diff = ms - Date.now()
  for (const [unit, size] of UNITS) if (Math.abs(diff) >= size) return rtf.format(Math.round(diff / size), unit)
  return 'agora há pouco'
}


const today = () =>
  new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

/** Último acesso registrado neste navegador; sem registro, cai para a última edição. */
function lastSeen<T extends { id: string; updatedAt: string }>(items: T[], seen: Record<string, number>) {
  return items
    .map((item) => ({ item, at: seen[item.id] ?? Date.parse(item.updatedAt), visited: item.id in seen }))
    .sort((a, b) => b.at - a.at)
}

export function Dashboard() {
  const campaigns = useQuery({ queryKey: ['campaigns'], queryFn: () => campaignsApi.list() })
  const templates = useQuery({ queryKey: ['templates'], queryFn: templatesApi.list })

  const recentCampaigns = lastSeen(campaigns.data ?? [], recentIndex('campaign'))
  const recentTemplates = lastSeen(templates.data ?? [], recentIndex('template'))

  // "Próxima mesa": sessão em andamento primeiro, depois a agendada mais cedo, depois as sem dia.
  const rank = (c: Campaign) =>
    !c.nextSession ? Infinity : c.nextSession.status === 'active' ? -Infinity : c.nextSession.scheduledAt ? Date.parse(c.nextSession.scheduledAt) : Number.MAX_SAFE_INTEGER
  const nextTable = [...(campaigns.data ?? [])].filter((c) => c.nextSession && c.status !== 'finished').sort((a, b) => rank(a) - rank(b))[0]

  // "Continuar": o item mais recente entre campanhas e fichas.
  const top = [
    recentCampaigns[0] && { kind: 'campaign' as const, at: recentCampaigns[0].at, visited: recentCampaigns[0].visited, c: recentCampaigns[0].item },
    recentTemplates[0] && { kind: 'template' as const, at: recentTemplates[0].at, visited: recentTemplates[0].visited, t: recentTemplates[0].item },
  ]
    .filter(Boolean)
    .sort((a, b) => b!.at - a!.at)[0]
  // Com "Próxima mesa" no topo, "Continuar" só aparece se for uma ficha.
  const showContinue = top && (!nextTable || top.kind === 'template')
  // O item em 'Continuar' sai da lista; se era o único, a seção some em vez de ficar vazia.
  const campList = nextTable
    ? recentCampaigns.filter(({ item }) => item.id !== nextTable.id).slice(0, 4)
    : recentCampaigns.slice(top?.kind === 'campaign' ? 1 : 0, 5)
  const sheetList = recentTemplates.slice(showContinue && top?.kind === 'template' ? 1 : 0, 5)

  return (
    <div className="dash">
      <div className="container">
        <header className="dash-head">
          <p className="dash-date">{today()}</p>
          <div className="dash-head-actions">
            <Link to="/campaigns/new" className="btn btn-secondary">
              <IconPlus /> Nova campanha
            </Link>
            <Link to="/characters/new" className="btn btn-secondary">
              <IconPlus /> Nova ficha
            </Link>
            <Link to="/campaigns?join" className="btn btn-ghost">
              <IconJoin /> Entrar numa mesa
            </Link>
          </div>
        </header>

        <div className="dash-main">
          {nextTable && (
            <section className="dash-continue" aria-labelledby="dash-next-title">
              <h1 id="dash-next-title" className="dash-title">
                Próxima mesa
              </h1>
              <NextTable c={nextTable} />
            </section>
          )}

          {showContinue && top && (
            <section className="dash-continue" aria-labelledby="dash-continue-title">
              {nextTable ? (
                <h2 id="dash-continue-title" className="dash-section-title">
                  Continuar de onde parou
                </h2>
              ) : (
                <h1 id="dash-continue-title" className="dash-title">
                  Continuar de onde parou
                </h1>
              )}
              {top.kind === 'campaign' ? (
                <ContinueCampaign c={top.c} at={top.at} visited={top.visited} quiet={!!nextTable} />
              ) : (
                <ContinueTemplate t={top.t} at={top.at} visited={top.visited} quiet={!!nextTable} />
              )}
            </section>
          )}

          {!(campaigns.isSuccess && recentCampaigns.length > 0 && campList.length === 0) && (
          <section aria-labelledby="dash-camps-title">
            <div className="dash-section-head">
              <h2 id="dash-camps-title" className="dash-section-title">
                Campanhas recentes
              </h2>
              <Link to="/campaigns" className="dash-section-link">
                Ver todas <IconArrowRight />
              </Link>
            </div>
            {campaigns.isPending ? (
              <div className="dash-camp-grid">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="dash-card dash-camp dash-skel">
                    <div className="skeleton-banner dash-cover" />
                    <div className="dash-camp-body">
                      <div className="skeleton-line skeleton-line-lg" />
                      <div className="skeleton-line skeleton-line-sm" />
                    </div>
                  </div>
                ))}
              </div>
            ) : campaigns.isError ? (
              <p className="auth-error">Não foi possível carregar suas campanhas.</p>
            ) : recentCampaigns.length === 0 ? (
              <Empty icon={<IconUsers />} title="Nenhuma campanha ainda" lead="Crie a sua ou entre em uma mesa com o código do Mestre.">
                <Link to="/campaigns/new" className="btn btn-primary btn-sm">
                  Criar campanha
                </Link>
                <Link to="/campaigns?join" className="btn btn-ghost btn-sm">
                  <IconJoin /> Entrar numa mesa
                </Link>
              </Empty>
            ) : (
              <ul className="dash-camp-grid">
                {campList.map(({ item: c, at, visited }, i) => (
                  <li key={c.id} className="dash-reveal" style={{ animationDelay: `${i * 60}ms` }}>
                    <Link to={`/campaigns/${c.id}`} className="dash-card dash-camp">
                      <Cover c={c} />
                      <div className="dash-camp-body">
                        <div className="dash-camp-name">{c.name}</div>
                        <div className="dash-meta">
                          <span className={`dash-chip ${c.status}`}>{STATUS_LABEL[c.status]}</span>
                          <span className="dash-chip">{c.isOwner ? 'Mestre' : 'Jogador'}</span>
                          {c.systemName && <span className="dash-meta-sys">{c.systemName}</span>}
                        </div>
                        <div className="dash-time">{visited ? 'Acessada' : 'Editada'} {timeAgo(at)}</div>
                      </div>
                      <IconArrowRight />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          )}

          {!(templates.isSuccess && recentTemplates.length > 0 && sheetList.length === 0) && (
          <section aria-labelledby="dash-sheets-title">
            <div className="dash-section-head">
              <h2 id="dash-sheets-title" className="dash-section-title">
                Fichas recentes
              </h2>
              <Link to="/characters" className="dash-section-link">
                Ver todas <IconArrowRight />
              </Link>
            </div>
            {templates.isPending ? (
              <div className="dash-sheet-grid">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="dash-card dash-sheet dash-skel">
                    <div className="skeleton-portrait dash-portrait" />
                    <div className="dash-sheet-body">
                      <div className="skeleton-line skeleton-line-lg" />
                      <div className="skeleton-line skeleton-line-xs" />
                    </div>
                  </div>
                ))}
              </div>
            ) : templates.isError ? (
              <p className="auth-error">Não foi possível carregar suas fichas.</p>
            ) : recentTemplates.length === 0 ? (
              <Empty icon={<IconSheet />} title="Nenhuma ficha ainda" lead="A ficha é gerada pelo sistema da campanha: atributos validados, sem campos soltos.">
                <Link to="/characters/new" className="btn btn-primary btn-sm">
                  Criar ficha
                </Link>
              </Empty>
            ) : (
              <ul className="dash-sheet-grid">
                {sheetList.map(({ item: t, at, visited }, i) => (
                  <li key={t.id} className="dash-reveal" style={{ animationDelay: `${i * 60}ms` }}>
                    <Link to={`/characters/${t.id}`} className="dash-card dash-sheet">
                      <Portrait t={t} />
                      <div className="dash-sheet-body">
                        <div className="dash-sheet-name">{t.name}</div>
                        {t.systemName && <div className="dash-meta-sys">{t.systemName}</div>}
                        <div className="dash-time">
                          {visited ? 'acessada' : 'editada'} {timeAgo(at)}
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          )}
        </div>
      </div>
    </div>
  )
}

/** A mesa que vem aí: campanha, sessão, quem joga e o próximo passo (tabuleiro ou preparo). */
function NextTable({ c }: { c: Campaign }) {
  const ns = c.nextSession!
  const live = ns.status === 'active'
  const board = `/campaigns/${c.id}/sessions/${ns.id}/board`
  return (
    <div className="dash-card dash-hero dash-next" style={c.coverImageUrl ? { backgroundImage: `url(${c.coverImageUrl})` } : undefined}>
      <div className="dash-hero-body">
        <div className="dash-meta">
          {live && <span className="dash-chip dash-chip-live">Ao vivo</span>}
          <span className="dash-chip">{c.isOwner ? 'Mestre' : 'Jogador'}</span>
          {c.systemName && <span className="dash-meta-sys">{c.systemName}</span>}
        </div>
        <Link to={`/campaigns/${c.id}`} className="dash-hero-name">
          {c.name}
        </Link>
        <p className="dash-next-when">
          {nextSessionLabel(ns)}
          {ns.title && <span> · {ns.title}</span>}
        </p>
        <div className="dash-hero-foot">
          <span className="dash-next-table">
            {(c.players ?? []).slice(0, 5).map((p) => (
              <span key={p.id} className="facepile-avatar">
                <Avatar url={p.avatarUrl} name={p.username} />
              </span>
            ))}
            <span className="dash-time">{seatsLabel(c.memberCount, c.maxPlayers)}</span>
          </span>
          <span className="dash-next-actions">
            {!live && !ns.scheduledAt && c.isOwner && (
              <Link to={`/campaigns/${c.id}/sessoes`} className="btn btn-ghost btn-sm">
                Marcar dia
              </Link>
            )}
            {live || c.isOwner ? (
              <Link to={board} className="btn btn-primary btn-sm">
                <IconGrid /> {live ? 'Abrir tabuleiro' : 'Preparar mapa'}
              </Link>
            ) : (
              <Link to={`/campaigns/${c.id}`} className="btn btn-primary btn-sm">
                Abrir campanha <IconArrowRight />
              </Link>
            )}
          </span>
        </div>
      </div>
    </div>
  )
}

function Cover({ c }: { c: Campaign }) {
  return (
    <div className="dash-cover" style={c.coverImageUrl ? { backgroundImage: `url(${c.coverImageUrl})` } : undefined}>
      {!c.coverImageUrl && <span>{initials(c.name)}</span>}
    </div>
  )
}

function Portrait({ t }: { t: CharacterTemplate }) {
  return <div className="dash-portrait">{t.portraitUrl ? <img src={t.portraitUrl} alt="" /> : initials(t.name)}</div>
}

function ContinueCampaign({ c, at, visited, quiet }: { c: Campaign; at: number; visited: boolean; quiet?: boolean }) {
  return (
    <Link to={`/campaigns/${c.id}`} className="dash-card dash-hero" style={c.coverImageUrl ? { backgroundImage: `url(${c.coverImageUrl})` } : undefined}>
      <div className="dash-hero-body">
        <div className="dash-meta">
          <span className={`dash-chip ${c.status}`}>{STATUS_LABEL[c.status]}</span>
          <span className="dash-chip">{c.isOwner ? 'Mestre' : 'Jogador'}</span>
          {c.systemName && <span className="dash-meta-sys">{c.systemName}</span>}
        </div>
        <div className="dash-hero-name">{c.name}</div>
        {c.description && <p className="dash-hero-desc">{c.description}</p>}
        <div className="dash-hero-foot">
          <span className="dash-time">
            {c.memberCount} {c.memberCount === 1 ? 'membro' : 'membros'} · {visited ? 'acessada' : 'editada'} {timeAgo(at)}
          </span>
          <span className={`btn btn-sm ${quiet ? 'btn-secondary' : 'btn-primary'}`}>
            Abrir campanha <IconArrowRight />
          </span>
        </div>
      </div>
    </Link>
  )
}

function ContinueTemplate({ t, at, visited, quiet }: { t: CharacterTemplate; at: number; visited: boolean; quiet?: boolean }) {
  return (
    <Link to={`/characters/${t.id}`} className="dash-card dash-hero dash-hero-sheet">
      <Portrait t={t} />
      <div className="dash-hero-body">
        <div className="dash-meta">
          <span className="dash-chip">Ficha</span>
          {t.systemName && <span className="dash-meta-sys">{t.systemName}</span>}
        </div>
        <div className="dash-hero-name">{t.name}</div>
        {t.backstory && <p className="dash-hero-desc">{t.backstory}</p>}
        <div className="dash-hero-foot">
          <span className="dash-time">
            {visited ? 'acessada' : 'editada'} {timeAgo(at)}
          </span>
          <span className={`btn btn-sm ${quiet ? 'btn-secondary' : 'btn-primary'}`}>
            Abrir ficha <IconArrowRight />
          </span>
        </div>
      </div>
    </Link>
  )
}

function Empty({ icon, title, lead, children }: { icon: React.ReactNode; title: string; lead: string; children: React.ReactNode }) {
  return (
    <div className="dash-empty">
      <span className="dash-empty-icon">{icon}</span>
      <div>
        <div className="dash-empty-title">{title}</div>
        <p className="dash-empty-lead">{lead}</p>
        <div className="dash-empty-actions">{children}</div>
      </div>
    </div>
  )
}
