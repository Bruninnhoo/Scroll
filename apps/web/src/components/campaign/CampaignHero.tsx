import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Campaign, CampaignMemberJson } from '../../api/types'
import { IconArrowRight, IconCopy, IconEye, IconEyeOff } from '../Icons'
import { CampaignCover, StatusChip } from './CampaignCard'

const INVITE_VISIBLE_KEY = 'camp_invite_visible'
const MAX_VISIBLE = 5

const initials = (name: string | null) => (name || '?').slice(0, 2).toUpperCase()

export function Avatar({ url, name }: { url: string | null; name: string | null }) {
  return url ? <img src={url} alt="" /> : <span>{initials(name)}</span>
}

/** Jogadores (sem o Mestre) em pilha, com vagas fantasmas quando há limite. */
export function Facepile({ members, maxPlayers }: { members: CampaignMemberJson[]; maxPlayers: number | null }) {
  const count = members.length
  const overflow = count > MAX_VISIBLE ? count - (MAX_VISIBLE - 1) : 0
  const visible = members.slice(0, overflow > 0 ? MAX_VISIBLE - 1 : MAX_VISIBLE)
  const ghostCount = maxPlayers !== null ? Math.max(0, Math.min(maxPlayers - count, MAX_VISIBLE - visible.length - (overflow > 0 ? 1 : 0))) : 0
  const isFull = maxPlayers !== null && count >= maxPlayers
  const capacity = maxPlayers !== null ? (isFull ? 'Mesa lotada' : `${count} de ${maxPlayers} vagas`) : `${count} jogador${count !== 1 ? 'es' : ''}`

  return (
    <div className="facepile-wrap">
      <div className="facepile-avatars">
        {visible.map((m) => (
          <div key={m.id} className="facepile-avatar-wrap">
            <div className="facepile-avatar">
              <Avatar url={m.avatarUrl} name={m.username} />
            </div>
            <div className="facepile-profile-card" role="tooltip">
              <div className="facepile-profile-card-thumb">
                <Avatar url={m.avatarUrl} name={m.username} />
              </div>
              <div className="facepile-profile-card-info">
                <span className="facepile-profile-card-name">{m.username}</span>
                <span className="facepile-profile-card-since">Desde {new Date(m.memberSince).toLocaleDateString('pt-BR')}</span>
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

/** C7: o código só chega para o Mestre. Visível por padrão (é o que ele passa à mesa); ocultar é preferência local. */
export function InviteCode({ code }: { code: string }) {
  const [visible, setVisible] = useState(() => localStorage.getItem(INVITE_VISIBLE_KEY) !== 'false')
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
    <div className="camp-invite">
      <span className="camp-invite-label">Código da mesa</span>
      <span className="camp-invite-code" aria-label={visible ? code : 'Código oculto'}>
        {visible ? code : '••••••••'}
      </span>
      <button className="camp-invite-btn" title={visible ? 'Ocultar código' : 'Mostrar código'} aria-pressed={visible} onClick={toggle}>
        {visible ? <IconEyeOff /> : <IconEye />}
      </button>
      <button className={`camp-invite-btn${copied ? ' copied' : ''}`} title="Copiar código" onClick={copy}>
        <IconCopy />
      </button>
      <span className="camp-invite-hint" aria-live="polite">
        {copied ? 'Copiado!' : ''}
      </span>
    </div>
  )
}

/** Cabeçalho compacto: capa como faixa, identidade e ações. */
export function CampaignHeader({ campaign, actions }: { campaign: Campaign; actions: React.ReactNode }) {
  return (
    <header className="camp-head">
      <CampaignCover url={campaign.coverImageUrl} name={campaign.name} className="camp-head-cover" />
      <div className="camp-head-top">
        <Link to="/campaigns" className="camp-back">
          <IconArrowRight /> Campanhas
        </Link>
        <div className="camp-detail-actions">{actions}</div>
      </div>
      <div className="camp-head-main">
        <div className="camp-head-id">
          <div className="camp-hero-chips">
            <StatusChip status={campaign.status} />
            <span className={`camp-chip${campaign.isOwner ? ' camp-chip-owner' : ''}`}>{campaign.isOwner ? 'Mestre' : 'Jogador'}</span>
            {campaign.systemName && <span className="camp-tag camp-tag-system">{campaign.systemName}</span>}
          </div>
          <h1 className="camp-head-name">{campaign.name}</h1>
        </div>
        {campaign.inviteCode && <InviteCode code={campaign.inviteCode} />}
      </div>
    </header>
  )
}
