import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { campaignsApi, templatesApi } from '../api/endpoints'
import type { Campaign, CharacterTemplate } from '../api/types'
import { useUser } from '../auth'
import { initials } from '../components/characters/initials'
import { IconArrowRight, IconKey, IconLibrary, IconPlus, IconSheet, IconUsers } from '../components/Icons'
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

function greeting() {
  const h = new Date().getHours()
  return h < 6 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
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
  const user = useUser()
  const campaigns = useQuery({ queryKey: ['campaigns'], queryFn: () => campaignsApi.list() })
  const templates = useQuery({ queryKey: ['templates'], queryFn: templatesApi.list })

  const recentCampaigns = lastSeen(campaigns.data ?? [], recentIndex('campaign'))
  const recentTemplates = lastSeen(templates.data ?? [], recentIndex('template'))

  const owned = campaigns.data?.filter((c) => c.isOwner).length ?? 0
  const joined = (campaigns.data?.length ?? 0) - owned
  const sheets = templates.data?.length ?? 0
  const loaded = campaigns.isSuccess && templates.isSuccess

  // "Continuar": o item mais recente entre campanhas e fichas.
  const top = [
    recentCampaigns[0] && { kind: 'campaign' as const, at: recentCampaigns[0].at, visited: recentCampaigns[0].visited, c: recentCampaigns[0].item },
    recentTemplates[0] && { kind: 'template' as const, at: recentTemplates[0].at, visited: recentTemplates[0].visited, t: recentTemplates[0].item },
  ]
    .filter(Boolean)
    .sort((a, b) => b!.at - a!.at)[0]

  return (
    <div className="dash">
      <div className="container">
        <header className="dash-head">
          <div>
            <p className="dash-date">{today()}</p>
            <h1 className="dash-title">
              {greeting()}, <span>{user.username}</span>.
            </h1>
            <p className="dash-summary" aria-live="polite">
              {loaded ? summary(owned, joined, sheets) : <span className="skeleton-line skeleton-line-lg" />}
            </p>
          </div>
          <div className="dash-head-actions">
            <Link to="/campaigns/new" className="btn btn-primary">
              <IconPlus /> Nova campanha
            </Link>
            <Link to="/characters/new" className="btn btn-secondary">
              <IconPlus /> Nova ficha
            </Link>
          </div>
        </header>

        <div className="dash-grid">
          <div className="dash-main">
            {top && (
              <section className="dash-continue" aria-labelledby="dash-continue-title">
                <h2 id="dash-continue-title" className="dash-section-title">
                  Continuar de onde parou
                </h2>
                {top.kind === 'campaign' ? (
                  <ContinueCampaign c={top.c} at={top.at} visited={top.visited} />
                ) : (
                  <ContinueTemplate t={top.t} at={top.at} visited={top.visited} />
                )}
              </section>
            )}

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
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="dash-camp dash-skel">
                      <div className="skeleton-banner" />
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
                    <IconKey /> Entrar com código
                  </Link>
                </Empty>
              ) : (
                <ul className="dash-camp-grid">
                  {recentCampaigns.slice(top?.kind === 'campaign' ? 1 : 0, 4).map(({ item: c, at, visited }, i) => (
                    <li key={c.id} className="dash-reveal" style={{ animationDelay: `${i * 60}ms` }}>
                      <Link to={`/campaigns/${c.id}`} className="dash-camp">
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
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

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
                    <div key={i} className="dash-sheet dash-skel">
                      <div className="skeleton-portrait" />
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
                  {recentTemplates.slice(top?.kind === 'template' ? 1 : 0, 5).map(({ item: t, at, visited }, i) => (
                    <li key={t.id} className="dash-reveal" style={{ animationDelay: `${i * 60}ms` }}>
                      <Link to={`/characters/${t.id}`} className="dash-sheet">
                        <Portrait t={t} />
                        <div className="dash-sheet-body">
                          <div className="dash-sheet-name">{t.name}</div>
                          <div className="dash-time">
                            {t.systemName && <span>{t.systemName} · </span>}
                            {visited ? 'acessada' : 'editada'} {timeAgo(at)}
                          </div>
                        </div>
                        <IconArrowRight />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="dash-rail">
            <Link to="/library" className="dash-rail-card dash-rail-library">
              <span className="dash-rail-icon">
                <IconLibrary />
              </span>
              <span>
                <span className="dash-rail-title">Biblioteca</span>
                <span className="dash-rail-lead">Criaturas, itens, magias e mapas, seus ou da comunidade, para importar na campanha.</span>
              </span>
              <IconArrowRight />
            </Link>

            <Link to="/campaigns?join" className="dash-rail-card">
              <span className="dash-rail-icon">
                <IconKey />
              </span>
              <span>
                <span className="dash-rail-title">Entrar em uma campanha</span>
                <span className="dash-rail-lead">Use o código de 8 caracteres que o Mestre enviou.</span>
              </span>
              <IconArrowRight />
            </Link>

            <div className="dash-rail-card dash-profile">
              <span className="dash-avatar">
                {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : initials(user.username)}
              </span>
              <span>
                <span className="dash-rail-title">{user.username}</span>
                <span className="dash-rail-lead">
                  Na mesa desde {new Date(user.createdAt).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
                </span>
              </span>
              <Link to="/profile" className="btn btn-ghost btn-sm">
                Perfil
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}

function summary(owned: number, joined: number, sheets: number) {
  const parts = []
  if (owned) parts.push(`mestra ${owned} ${owned === 1 ? 'campanha' : 'campanhas'}`)
  if (joined) parts.push(`joga em ${joined}`)
  if (sheets) parts.push(`tem ${sheets} ${sheets === 1 ? 'ficha' : 'fichas'}`)
  if (!parts.length) return 'Sua mesa está vazia. Comece por uma campanha ou uma ficha.'
  const last = parts.pop()
  return `Você ${parts.length ? `${parts.join(', ')} e ${last}` : last}.`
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

function ContinueCampaign({ c, at, visited }: { c: Campaign; at: number; visited: boolean }) {
  return (
    <Link to={`/campaigns/${c.id}`} className="dash-hero">
      <Cover c={c} />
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
          <span className="btn btn-primary btn-sm">
            Abrir campanha <IconArrowRight />
          </span>
        </div>
      </div>
    </Link>
  )
}

function ContinueTemplate({ t, at, visited }: { t: CharacterTemplate; at: number; visited: boolean }) {
  return (
    <Link to={`/characters/${t.id}`} className="dash-hero dash-hero-sheet">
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
          <span className="btn btn-primary btn-sm">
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
      <span className="dash-rail-icon">{icon}</span>
      <div>
        <div className="dash-rail-title">{title}</div>
        <p className="dash-rail-lead">{lead}</p>
        <div className="dash-empty-actions">{children}</div>
      </div>
    </div>
  )
}
