import { useState } from 'react'
import type { Campaign, CampaignMemberJson } from '../../api/types'

const STATUS_META: Record<Campaign['status'], { label: string; cls: string }> = {
  active: { label: 'Ativa', cls: 'active' },
  on_hiatus: { label: 'Em Hiato', cls: 'on-hiatus' },
  finished: { label: 'Finalizada', cls: 'finished' },
  archived: { label: 'Arquivada', cls: 'archived' },
}

const INVITE_VISIBLE_KEY = 'camp_invite_visible'
const MAX_VISIBLE = 5

const initials = (name: string | null) => (name || '?').slice(0, 2).toUpperCase()

function Avatar({ url, name }: { url: string | null; name: string | null }) {
  return url ? <img src={url} alt={name ?? ''} /> : <span>{initials(name)}</span>
}

function Facepile({ members, maxPlayers }: { members: CampaignMemberJson[]; maxPlayers: number | null }) {
  const count = members.length
  const overflow = count > MAX_VISIBLE ? count - (MAX_VISIBLE - 1) : 0
  const visible = members.slice(0, overflow > 0 ? MAX_VISIBLE - 1 : MAX_VISIBLE)
  const ghostCount =
    maxPlayers !== null ? Math.max(0, Math.min(maxPlayers - count, MAX_VISIBLE - visible.length - (overflow > 0 ? 1 : 0))) : 0
  const isFull = maxPlayers !== null && count >= maxPlayers
  const capacity =
    maxPlayers !== null
      ? isFull
        ? 'Mesa lotada'
        : `${count} de ${maxPlayers} vagas`
      : `${count} jogador${count !== 1 ? 'es' : ''}`

  return (
    <div className="facepile-wrap">
      <div className="facepile-avatars">
        {visible.map((m) => (
          <div key={m.id} className="facepile-avatar-wrap">
            <div className="facepile-avatar">
              <Avatar url={m.avatarUrl} name={m.username} />
            </div>
            <div className="facepile-profile-card">
              <div className="facepile-profile-card-thumb">
                <Avatar url={m.avatarUrl} name={m.username} />
              </div>
              <div className="facepile-profile-card-info">
                <span className="facepile-profile-card-name">{m.username}</span>
                <span className="facepile-profile-card-since">
                  Membro desde {new Date(m.memberSince).toLocaleDateString('pt-BR')}
                </span>
              </div>
            </div>
          </div>
        ))}
        {overflow > 0 && (
          <div className="facepile-avatar facepile-avatar--overflow" title={`+${overflow} jogadores`}>
            <span>+{overflow}</span>
          </div>
        )}
        {Array.from({ length: ghostCount }, (_, i) => (
          <div key={i} className="facepile-avatar facepile-avatar--ghost" title="Vaga disponível">
            <span>+</span>
          </div>
        ))}
      </div>
      <span className={`facepile-capacity${isFull ? ' facepile-capacity--full' : ''}`}>{capacity}</span>
    </div>
  )
}

const Icon = ({ children }: { children: React.ReactNode }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
)

/** C7: o código só chega para o Mestre; o mascaramento é preferência local, como no legado. */
function InviteCode({ code }: { code: string }) {
  const [visible, setVisible] = useState(() => localStorage.getItem(INVITE_VISIBLE_KEY) === 'true')
  const [copied, setCopied] = useState(false)

  const toggle = () => {
    setVisible(!visible)
    localStorage.setItem(INVITE_VISIBLE_KEY, String(!visible))
  }
  const copy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="camp-detail-invite">
      <span className="camp-detail-invite-label">Código de convite</span>
      <div className="camp-detail-invite-row">
        <span className="camp-invite-code">{visible ? code : '•'.repeat(code.length)}</span>
        <button className="btn btn-ghost btn-sm camp-detail-invite-toggle" title={visible ? 'Ocultar código' : 'Exibir código'} onClick={toggle}>
          {visible ? (
            <Icon>
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </Icon>
          ) : (
            <Icon>
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
              <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </Icon>
          )}
        </button>
        <button className="btn btn-ghost btn-sm camp-detail-invite-toggle" title={copied ? 'Copiado!' : 'Copiar código'} onClick={copy}>
          {copied ? (
            <Icon>
              <polyline points="20 6 9 17 4 12" />
            </Icon>
          ) : (
            <Icon>
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </Icon>
          )}
        </button>
      </div>
    </div>
  )
}

export function CampaignHero({ campaign }: { campaign: Campaign }) {
  const status = STATUS_META[campaign.status]
  const owner = campaign.owner

  return (
    <div
      className="camp-detail-hero"
      style={campaign.coverImageUrl ? { backgroundImage: `url(${campaign.coverImageUrl})` } : undefined}
    >
      <div className="camp-detail-hero-overlay" />
      <div className="camp-detail-hero-content">
        <div className="camp-detail-meta">
          <div className="camp-detail-badges">
            <span className={`camp-status-badge ${status.cls}`}>{status.label}</span>
            <span className={`camp-role-badge ${campaign.isOwner ? 'owner' : 'member'}`}>
              {campaign.isOwner ? 'Mestre' : 'Jogador'}
            </span>
          </div>
          <h1 className="char-detail-name">{campaign.name}</h1>
          {(campaign.systemName || campaign.tags.length > 0) && (
            <div className="lib-card-tags" style={{ margin: '0.4rem 0 0.75rem' }}>
              {campaign.systemName && <span className="lib-tag lib-tag--system">{campaign.systemName}</span>}
              {campaign.tags.map((t) => (
                <span key={t} className="lib-tag">
                  {t}
                </span>
              ))}
            </div>
          )}
          {owner && (
            <div className="gm-badge">
              <div className="gm-badge-avatar">
                <Avatar url={owner.avatarUrl} name={owner.username} />
              </div>
              <span className="gm-badge-label">
                Mestrado por <strong>{owner.username}</strong>
              </span>
            </div>
          )}
          {campaign.description && <p className="camp-detail-desc">{campaign.description}</p>}
          {/* `members` inclui o Mestre; a lotação conta só jogadores (como `memberCount`). */}
          <Facepile members={(campaign.members ?? []).filter((m) => m.role === 'player')} maxPlayers={campaign.maxPlayers} />
        </div>
        {campaign.inviteCode && <InviteCode code={campaign.inviteCode} />}
      </div>
    </div>
  )
}
