import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Campaign } from '../../api/types'
import { initials } from '../characters/initials'

export const STATUS_LABEL: Record<Campaign['status'], string> = {
  active: 'Ativa',
  on_hiatus: 'Em hiato',
  finished: 'Finalizada',
  archived: 'Arquivada',
}

export type CampaignCardData = Pick<Campaign, 'name' | 'coverImageUrl' | 'systemName' | 'tags' | 'status' | 'isOwner' | 'nextSession' | 'players'> & {
  memberCount?: number
  maxPlayers?: number | null
}

const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

/** "Sessão 2 · sáb., 14/11, 20:00", "Sessão 1 ainda sem dia" ou "Sessão 3 em andamento". */
export function nextSessionLabel(ns: NonNullable<Campaign['nextSession']>) {
  if (ns.status === 'active') return `Sessão ${ns.sessionNumber} em andamento`
  return ns.scheduledAt ? `Sessão ${ns.sessionNumber} · ${fmtWhen(ns.scheduledAt)}` : `Sessão ${ns.sessionNumber} ainda sem dia`
}

/** Cadeiras na linguagem da mesa: "3 cadeiras livres", "Mesa cheia". */
export function seatsLabel(count: number, max: number | null | undefined) {
  if (max == null) return `${count} ${count === 1 ? 'jogador' : 'jogadores'}`
  const free = max - count
  return free <= 0 ? 'Mesa cheia' : `${free} ${free === 1 ? 'cadeira livre' : 'cadeiras livres'}`
}

export function Avatar({ url, name }: { url: string | null; name: string | null }) {
  return url ? <img src={url} alt="" /> : <span>{(name || '?').slice(0, 2).toUpperCase()}</span>
}

export function CampaignCover({ url, name, className = '' }: { url: string | null; name: string; className?: string }) {
  return (
    <div className={`camp-cover ${className}`} style={url ? { backgroundImage: `url(${url})` } : undefined}>
      {!url && <span>{initials(name || '?')}</span>}
    </div>
  )
}

export function StatusChip({ status }: { status: Campaign['status'] }) {
  return <span className={`camp-chip camp-chip-${status}`}>{STATUS_LABEL[status]}</span>
}

/** Card de campanha: lista e pré-visualização do formulário. `to` torna o card inteiro clicável; `menu` flutua sobre a capa. */
export function CampaignCard({ c, to, menu }: { c: CampaignCardData; to?: string; menu?: ReactNode }) {
  const members = c.memberCount ?? 0
  return (
    <article className="camp-card">
      <CampaignCover url={c.coverImageUrl} name={c.name} />
      <div className="camp-card-top">
        <span className={`camp-chip${c.isOwner ? ' camp-chip-owner' : ''}`}>{c.isOwner ? 'Mestre' : 'Jogador'}</span>
        {menu}
      </div>
      <div className="camp-card-body">
        <h3 className="camp-card-name">{to ? <Link to={to}>{c.name || 'Sem nome'}</Link> : c.name || 'Sem nome'}</h3>
        <div className="camp-card-tags">
          {c.systemName && <span className="camp-tag camp-tag-system">{c.systemName}</span>}
          {c.tags.slice(0, 3).map((t) => (
            <span key={t} className="camp-tag-text">
              #{t}
            </span>
          ))}
        </div>
        {c.nextSession !== undefined && (
          <p className={`camp-card-next${c.nextSession?.status === 'active' ? ' is-live' : ''}`}>
            {c.nextSession ? nextSessionLabel(c.nextSession) : 'Nenhuma sessão marcada'}
          </p>
        )}
        <div className="camp-card-foot">
          {c.players && c.players.length > 0 && (
            <span className="camp-card-faces" aria-hidden>
              {c.players.slice(0, 4).map((p) => (
                <span key={p.id} className="facepile-avatar">
                  <Avatar url={p.avatarUrl} name={p.username} />
                </span>
              ))}
            </span>
          )}
          <span className="camp-card-members">{seatsLabel(members, c.maxPlayers)}</span>
          <StatusChip status={c.status} />
        </div>
      </div>
    </article>
  )
}
