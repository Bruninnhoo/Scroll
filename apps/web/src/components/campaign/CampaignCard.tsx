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

export type CampaignCardData = Pick<Campaign, 'name' | 'coverImageUrl' | 'systemName' | 'tags' | 'status' | 'isOwner'> & {
  memberCount?: number
  maxPlayers?: number | null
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
        <StatusChip status={c.status} />
        {menu}
      </div>
      <div className="camp-card-body">
        <h3 className="camp-card-name">{to ? <Link to={to}>{c.name || 'Sem nome'}</Link> : c.name || 'Sem nome'}</h3>
        <div className="camp-card-tags">
          {c.systemName && <span className="camp-tag camp-tag-system">{c.systemName}</span>}
          {c.tags.slice(0, 3).map((t) => (
            <span key={t} className="camp-tag">
              {t}
            </span>
          ))}
          {c.tags.length > 3 && <span className="camp-tag camp-tag-more">+{c.tags.length - 3}</span>}
        </div>
        <div className="camp-card-foot">
          <span className={`camp-chip${c.isOwner ? ' camp-chip-owner' : ''}`}>{c.isOwner ? 'Mestre' : 'Jogador'}</span>
          <span className="camp-card-members">
            {members} {members === 1 ? 'jogador' : 'jogadores'}
            {c.maxPlayers != null && ` de ${c.maxPlayers}`}
          </span>
        </div>
      </div>
    </article>
  )
}
