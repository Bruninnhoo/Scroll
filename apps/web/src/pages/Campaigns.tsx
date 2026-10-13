import type { CampaignStatus } from '@scrollforge/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { campaignsApi } from '../api/endpoints'
import type { Campaign } from '../api/types'
import { initials } from '../components/characters/initials'
import { ConfirmModal } from '../components/ConfirmModal'
import { IconBook, IconKey, IconPlus, IconUsers } from '../components/Icons'
import { Modal } from '../components/Modal'
import { useToast } from '../toast'

const CAMP_GRADIENTS = [
  'linear-gradient(135deg, #1a1040 0%, #5a1a5a 100%)',
  'linear-gradient(135deg, #0a2240 0%, #0a4a3a 100%)',
  'linear-gradient(135deg, #3a1400 0%, #6a3000 100%)',
  'linear-gradient(135deg, #0e2a0e 0%, #1a5a30 100%)',
  'linear-gradient(135deg, #28083a 0%, #4a1060 100%)',
  'linear-gradient(135deg, #2a0808 0%, #5a1010 100%)',
]

const STATUS_META: Record<CampaignStatus, { label: string; cls: string }> = {
  active: { label: 'Ativa', cls: 'active' },
  on_hiatus: { label: 'Em Hiato', cls: 'on-hiatus' },
  finished: { label: 'Finalizada', cls: 'finished' },
  archived: { label: 'Arquivada', cls: 'archived' },
}

/** Capa como background (o menu fica por cima); skeleton até a imagem carregar. */
function CampaignBanner({ url, name, children }: { url: string | null; name: string; children: ReactNode }) {
  const [loaded, setLoaded] = useState(!url)

  useEffect(() => {
    if (!url) return setLoaded(true)
    setLoaded(false)
    const img = new Image()
    img.onload = img.onerror = () => setLoaded(true)
    img.src = url
    return () => {
      img.onload = img.onerror = null
    }
  }, [url])

  const style = !loaded
    ? {}
    : url
      ? { backgroundImage: `url(${url})` }
      : { background: CAMP_GRADIENTS[name.charCodeAt(0) % CAMP_GRADIENTS.length] }

  return (
    <div className="camp-card-banner" style={style}>
      {!loaded && <div className="skeleton-banner" style={{ position: 'absolute', inset: 0, borderRadius: 'inherit' }} />}
      {loaded && !url && <div className="camp-card-banner-initials">{initials(name)}</div>}
      {children}
    </div>
  )
}

const ICONS = {
  edit: <path d="M11 2l3 3-8 8H3v-3l8-8z" />,
  remove: (
    <>
      <polyline points="2 4 14 4" />
      <path d="M5 4V2h6v2M6 7v5M10 7v5" />
      <path d="M3 4l1 10h8l1-10" />
    </>
  ),
  leave: <path d="M10 3h3a1 1 0 011 1v8a1 1 0 01-1 1h-3M7 11l4-3-4-3M1 8h9" />,
  restore: (
    <>
      <polyline points="1 4 1 10 7 10" />
      <path d="M3.51 15a9 9 0 1 0 .49-8.49" />
    </>
  ),
}

function MenuItem({
  icon,
  danger,
  disabled,
  onClick,
  children,
}: {
  icon: keyof typeof ICONS
  danger?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button className={`camp-card-dropdown-item${danger ? ' danger' : ''}`} disabled={disabled} onClick={onClick}>
      <svg
        width="13"
        height="13"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ICONS[icon]}
      </svg>
      {children}
    </button>
  )
}

function SkeletonGrid({ count }: { count: number }) {
  return (
    <div className="chars-grid">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="camp-card-skeleton">
          <div className="skeleton-banner" />
          <div className="camp-card-body">
            <div className="skeleton-line skeleton-line-lg" />
            <div className="skeleton-line skeleton-line-sm" />
            <div className="skeleton-badges">
              <div className="skeleton-badge" />
              <div className="skeleton-badge" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function Campaigns() {
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [section, setSection] = useState<'ativas' | 'arquivadas'>('ativas')
  const [searchParams] = useSearchParams()
  const [showJoin, setShowJoin] = useState(searchParams.has('join'))
  const [inviteCode, setInviteCode] = useState('')
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Campaign | null>(null)
  const [deleteLibrary, setDeleteLibrary] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState<Campaign | null>(null)

  const active = useQuery({ queryKey: ['campaigns'], queryFn: () => campaignsApi.list() })
  // RN-04: arquivadas só vêm com includeArchived; buscadas ao abrir a aba pela primeira vez.
  const archived = useQuery({
    queryKey: ['campaigns', 'archived'],
    queryFn: async () => (await campaignsApi.list(true)).filter((c) => c.status === 'archived'),
    enabled: section === 'arquivadas',
  })

  useEffect(() => {
    if (!openMenuId) return
    const close = () => setOpenMenuId(null)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [openMenuId])

  // ['campaigns'] cobre as duas abas (prefixo).
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['campaigns'] })

  const join = useMutation({
    mutationFn: () => campaignsApi.join(inviteCode.trim()),
    onSuccess: (c) => {
      void refresh()
      toast.success('Bem-vindo!', `Você entrou em "${c.name}".`)
      setShowJoin(false)
      setInviteCode('')
    },
    onError: (err) => toast.error('Erro ao entrar', errorMessage(err)),
  })

  const remove = useMutation({
    mutationFn: (c: Campaign) => campaignsApi.remove(c.id, deleteLibrary),
    onSuccess: (_, c) => {
      void refresh()
      // a biblioteca privada pode ter sumido junto
      if (deleteLibrary) void queryClient.invalidateQueries({ queryKey: ['libraries'] })
      toast.success('Campanha Removida', `"${c.name}" foi excluída.`)
      closeDelete()
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  const leave = useMutation({
    mutationFn: (c: Campaign) => campaignsApi.leave(c.id),
    onSuccess: (_, c) => {
      void refresh()
      toast.success('Você saiu', `Saiu de "${c.name}".`)
      setConfirmLeave(null)
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  const restore = useMutation({
    mutationFn: (c: Campaign) => campaignsApi.update(c.id, { status: 'active' }),
    onSuccess: (c) => {
      void refresh()
      void queryClient.invalidateQueries({ queryKey: ['campaign', c.id] })
      toast.success('Campanha Reativada', `"${c.name}" está ativa novamente.`)
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  const closeDelete = () => {
    setConfirmDelete(null)
    setDeleteLibrary(false)
  }

  const closeJoin = () => {
    setShowJoin(false)
    setInviteCode('')
  }

  const card = (c: Campaign) => {
    const menu = (action: () => void) => () => {
      setOpenMenuId(null)
      action()
    }
    return (
      <div key={c.id} className="camp-card-root" onClick={() => navigate(`/campaigns/${c.id}`)}>
        <CampaignBanner url={c.coverImageUrl} name={c.name}>
          <div className="camp-card-menu-wrap" onClick={(e) => e.stopPropagation()}>
            <button
              className="camp-card-menu-btn"
              title="Opções"
              aria-label="Opções"
              onClick={() => setOpenMenuId(openMenuId === c.id ? null : c.id)}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <circle cx="8" cy="3" r="1.4" />
                <circle cx="8" cy="8" r="1.4" />
                <circle cx="8" cy="13" r="1.4" />
              </svg>
            </button>

            {openMenuId === c.id && (
              <div className="camp-card-dropdown">
                {c.isOwner ? (
                  <>
                    {c.status === 'archived' ? (
                      <MenuItem
                        icon="restore"
                        disabled={restore.isPending && restore.variables.id === c.id}
                        onClick={menu(() => restore.mutate(c))}
                      >
                        Reativar
                      </MenuItem>
                    ) : (
                      <MenuItem icon="edit" onClick={menu(() => navigate(`/campaigns/${c.id}/edit`))}>
                        Editar Campanha
                      </MenuItem>
                    )}
                    <div className="camp-card-dropdown-divider" />
                    <MenuItem icon="remove" danger onClick={menu(() => setConfirmDelete(c))}>
                      Excluir
                    </MenuItem>
                  </>
                ) : (
                  <MenuItem icon="leave" danger onClick={menu(() => setConfirmLeave(c))}>
                    Sair da Campanha
                  </MenuItem>
                )}
              </div>
            )}
          </div>
        </CampaignBanner>

        <div className="camp-card-body">
          <div className="camp-card-name">{c.name}</div>
          {(c.systemName || c.tags.length > 0) && (
            <div className="lib-card-tags" style={{ marginBottom: '0.4rem' }}>
              {c.systemName && <span className="lib-tag lib-tag--system">{c.systemName}</span>}
              {c.tags.slice(0, 3).map((t) => (
                <span key={t} className="lib-tag">
                  {t}
                </span>
              ))}
            </div>
          )}
          <div className="camp-card-badges">
            <span className={`camp-role-badge ${c.isOwner ? 'owner' : 'member'}`}>{c.isOwner ? 'Mestre' : 'Jogador'}</span>
            <span className={`camp-status-badge ${STATUS_META[c.status].cls}`}>{STATUS_META[c.status].label}</span>
            <span className="camp-member-count">
              {c.memberCount} jogador{c.memberCount !== 1 ? 'es' : ''}
            </span>
          </div>
        </div>
      </div>
    )
  }

  const current = section === 'ativas' ? active : archived

  return (
    <div className="chars-page">
      <div className="container">
        <div className="chars-header">
          <h1 className="chars-title">Minhas Campanhas</h1>
          <div className="chars-header-actions">
            <button className="btn btn-ghost" onClick={() => setShowJoin(true)}>
              <IconKey /> Entrar com Código
            </button>
            <Link to="/campaigns/new" className="btn btn-primary">
              <IconPlus /> Nova Campanha
            </Link>
          </div>
        </div>

        <div className="camp-section-tabs">
          <button
            className={`camp-section-tab${section === 'ativas' ? ' camp-section-tab--active' : ''}`}
            onClick={() => setSection('ativas')}
          >
            Ativas
            {!!active.data?.length && <span className="camp-tab-badge">{active.data.length}</span>}
          </button>
          <button
            className={`camp-section-tab${section === 'arquivadas' ? ' camp-section-tab--active' : ''}`}
            onClick={() => setSection('arquivadas')}
          >
            Arquivadas
            {!!archived.data?.length && <span className="camp-tab-badge">{archived.data.length}</span>}
          </button>
        </div>

        {current.error && (
          <div className="auth-error" style={{ marginBottom: '1.5rem' }}>
            Não foi possível carregar as campanhas. {errorMessage(current.error)}
          </div>
        )}

        {current.isPending ? (
          <SkeletonGrid count={section === 'ativas' ? 6 : 3} />
        ) : current.data?.length ? (
          <div className="chars-grid">{current.data.map(card)}</div>
        ) : current.error ? null : section === 'ativas' ? (
          <div className="chars-empty">
            <div className="chars-empty-rune">
              <IconUsers />
            </div>
            <p className="chars-empty-title">Nenhuma campanha ainda</p>
            <p className="chars-empty-desc">Crie uma nova campanha ou entre com um código de convite.</p>
            <div className="chars-empty-actions">
              <button className="btn btn-ghost" onClick={() => setShowJoin(true)}>
                Entrar com Código
              </button>
              <Link to="/campaigns/new" className="btn btn-primary">
                Criar Campanha
              </Link>
            </div>
          </div>
        ) : (
          <div className="chars-empty">
            <div className="chars-empty-rune">
              <IconBook />
            </div>
            <p className="chars-empty-title">Nenhuma campanha arquivada</p>
            <p className="chars-empty-desc">Campanhas arquivadas ficam aqui preservadas para consulta.</p>
          </div>
        )}
      </div>

      {showJoin && (
        <Modal onClose={closeJoin} className="camp-join-backdrop" labelledBy="camp-join-title">
          <div className="camp-join-modal">
            <div className="camp-join-title" id="camp-join-title">
              Entrar em Campanha
            </div>
            <p className="camp-join-desc">Insira o código de convite fornecido pelo Mestre.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (inviteCode.trim()) join.mutate()
              }}
            >
              <input
                className="form-input camp-join-input"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="Ex: AB12CD34"
                maxLength={8}
                autoFocus
              />
              <div className="camp-join-actions">
                <button type="submit" className="btn btn-primary" disabled={join.isPending || !inviteCode.trim()}>
                  {join.isPending ? 'Entrando...' : 'Entrar'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={closeJoin}>
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}

      {confirmDelete && (
        <ConfirmModal
          title="Excluir campanha?"
          danger
          busy={remove.isPending}
          confirmLabel={remove.isPending ? 'Excluindo...' : 'Confirmar exclusão'}
          message={
            <>
              <strong style={{ color: 'var(--text-bright)' }}>{confirmDelete.name}</strong> e todo o seu conteúdo serão
              removidos permanentemente. Esta ação não pode ser desfeita.
              <label className="confirm-modal-check">
                <input type="checkbox" checked={deleteLibrary} onChange={(e) => setDeleteLibrary(e.target.checked)} />
                Excluir também a biblioteca privada vinculada
              </label>
            </>
          }
          onConfirm={() => remove.mutate(confirmDelete)}
          onCancel={closeDelete}
        />
      )}

      {confirmLeave && (
        <ConfirmModal
          title="Sair da campanha?"
          danger
          busy={leave.isPending}
          confirmLabel={leave.isPending ? 'Saindo...' : 'Confirmar saída'}
          message={
            <>
              Você irá sair de <strong style={{ color: 'var(--text-bright)' }}>{confirmLeave.name}</strong>. Para voltar
              precisará de um novo código de convite.
            </>
          }
          onConfirm={() => leave.mutate(confirmLeave)}
          onCancel={() => setConfirmLeave(null)}
        />
      )}
    </div>
  )
}
