import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { campaignsApi } from '../api/endpoints'
import type { Campaign } from '../api/types'
import { CampaignCard } from '../components/campaign/CampaignCard'
import { ConfirmModal } from '../components/ConfirmModal'
import { IconBook, IconEdit, IconJoin, IconLogout, IconMore, IconPlus, IconRestore, IconTrash, IconUsers } from '../components/Icons'
import { Modal } from '../components/Modal'
import { useToast } from '../toast'

function MenuItem({ icon, danger, disabled, onClick, children }: { icon: ReactNode; danger?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button className={`camp-menu-item${danger ? ' danger' : ''}`} role="menuitem" disabled={disabled} onClick={onClick}>
      {icon}
      {children}
    </button>
  )
}

function SkeletonGrid({ count }: { count: number }) {
  return (
    <div className="camp-grid">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="camp-card camp-card-skeleton">
          <div className="skeleton-banner camp-cover" />
          <div className="camp-card-body">
            <div className="skeleton-line skeleton-line-lg" />
            <div className="skeleton-badges">
              <div className="skeleton-badge" />
              <div className="skeleton-badge" />
            </div>
            <div className="skeleton-line skeleton-line-sm" />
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
  const [searchParams] = useSearchParams()

  const [section, setSection] = useState<'ativas' | 'arquivadas'>('ativas')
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

  const closeDelete = () => {
    setConfirmDelete(null)
    setDeleteLibrary(false)
  }
  const closeJoin = () => {
    setShowJoin(false)
    setInviteCode('')
  }

  const join = useMutation({
    mutationFn: () => campaignsApi.join(inviteCode.trim()),
    onSuccess: (c) => {
      void refresh()
      toast.success('Você entrou na mesa', `Agora é vincular uma ficha em "${c.name}".`)
      closeJoin()
    },
    onError: (err) => toast.error('Erro ao entrar', errorMessage(err)),
  })

  const remove = useMutation({
    mutationFn: (c: Campaign) => campaignsApi.remove(c.id, deleteLibrary),
    onSuccess: (_, c) => {
      void refresh()
      if (deleteLibrary) void queryClient.invalidateQueries({ queryKey: ['libraries'] })
      toast.success('Campanha excluída', `"${c.name}" foi removida.`)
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
      toast.success('Campanha reativada', `"${c.name}" está ativa novamente.`)
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  const menuFor = (c: Campaign) => {
    const run = (action: () => void) => () => {
      setOpenMenuId(null)
      action()
    }
    return (
      <div className="camp-menu" onClick={(e) => e.stopPropagation()}>
        <button
          className="camp-menu-btn"
          aria-label="Opções da campanha"
          aria-haspopup="menu"
          aria-expanded={openMenuId === c.id}
          onClick={() => setOpenMenuId(openMenuId === c.id ? null : c.id)}
        >
          <IconMore />
        </button>
        {openMenuId === c.id && (
          <div className="camp-menu-list" role="menu">
            {c.isOwner ? (
              <>
                {c.status === 'archived' ? (
                  <MenuItem icon={<IconRestore />} disabled={restore.isPending && restore.variables.id === c.id} onClick={run(() => restore.mutate(c))}>
                    Reativar
                  </MenuItem>
                ) : (
                  <MenuItem icon={<IconEdit />} onClick={run(() => navigate(`/campaigns/${c.id}/edit`))}>
                    Editar
                  </MenuItem>
                )}
                <MenuItem icon={<IconTrash />} danger onClick={run(() => setConfirmDelete(c))}>
                  Excluir
                </MenuItem>
              </>
            ) : (
              <MenuItem icon={<IconLogout />} danger onClick={run(() => setConfirmLeave(c))}>
                Sair da campanha
              </MenuItem>
            )}
          </div>
        )}
      </div>
    )
  }

  const current = section === 'ativas' ? active : archived

  return (
    <div className="chars-page">
      <div className="container">
        <div className="chars-header camp-header">
          <h1 className="chars-title">Campanhas</h1>
          <div className="tabs camp-tabs" role="tablist" aria-label="Campanhas">
            {(['ativas', 'arquivadas'] as const).map((s) => {
              const n = (s === 'ativas' ? active : archived).data?.length
              return (
                <button key={s} role="tab" className="tab" aria-selected={section === s} onClick={() => setSection(s)}>
                  {s === 'ativas' ? 'Ativas' : 'Arquivadas'}
                  {!!n && <span className="camp-tab-badge">{n}</span>}
                </button>
              )
            })}
          </div>
          <div className="chars-header-actions">
            <button className="btn btn-ghost" onClick={() => setShowJoin(true)}>
              <IconJoin /> Entrar numa mesa
            </button>
            <Link to="/campaigns/new" className="btn btn-primary">
              <IconPlus /> Nova campanha
            </Link>
          </div>
        </div>

        {current.error && <div className="auth-error" style={{ marginBottom: '1.5rem' }}>Não foi possível carregar as campanhas. {errorMessage(current.error)}</div>}

        {current.isPending ? (
          <SkeletonGrid count={section === 'ativas' ? 6 : 3} />
        ) : current.data?.length ? (
          <div className="camp-grid">
            {current.data.map((c) => (
              <CampaignCard key={c.id} c={c} to={`/campaigns/${c.id}`} menu={menuFor(c)} />
            ))}
          </div>
        ) : current.error ? null : section === 'ativas' ? (
          <div className="chars-empty">
            <div className="chars-empty-rune">
              <IconUsers />
            </div>
            <p className="chars-empty-title">Nenhuma campanha ainda</p>
            <p className="chars-empty-desc">Crie a sua ou entre em uma mesa com o código do Mestre.</p>
            <div className="chars-empty-actions">
              <button className="btn btn-ghost" onClick={() => setShowJoin(true)}>
                <IconJoin /> Entrar numa mesa
              </button>
              <Link to="/campaigns/new" className="btn btn-primary">
                Criar campanha
              </Link>
            </div>
          </div>
        ) : (
          <div className="chars-empty">
            <div className="chars-empty-rune">
              <IconBook />
            </div>
            <p className="chars-empty-title">Nenhuma campanha arquivada</p>
            <p className="chars-empty-desc">Campanhas arquivadas ficam aqui, somente leitura, até você reativá-las.</p>
          </div>
        )}
      </div>

      {showJoin && (
        <Modal onClose={closeJoin} className="camp-join-backdrop" labelledBy="camp-join-title">
          <div className="camp-join-modal">
            <div className="camp-join-icon">
              <IconJoin />
            </div>
            <h2 className="camp-join-title" id="camp-join-title">
              Entrar em uma campanha
            </h2>
            <p className="camp-join-desc">Digite o código de 8 caracteres que o Mestre enviou.</p>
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
                placeholder="AB12CD34"
                maxLength={8}
                autoComplete="off"
                spellCheck={false}
                aria-label="Código de convite"
                autoFocus
              />
              <div className="camp-join-actions">
                <button type="button" className="btn btn-ghost" onClick={closeJoin}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={join.isPending || inviteCode.trim().length < 8}>
                  {join.isPending ? 'Entrando…' : 'Entrar'}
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
          confirmLabel={remove.isPending ? 'Excluindo…' : 'Excluir campanha'}
          message={
            <>
              <strong style={{ color: 'var(--text-bright)' }}>{confirmDelete.name}</strong> e todo o seu conteúdo serão removidos. Esta ação não pode ser desfeita.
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
          confirmLabel={leave.isPending ? 'Saindo…' : 'Sair'}
          message={
            <>
              Você deixará <strong style={{ color: 'var(--text-bright)' }}>{confirmLeave.name}</strong>. Para voltar, será preciso um novo código de convite.
            </>
          }
          onConfirm={() => leave.mutate(confirmLeave)}
          onCancel={() => setConfirmLeave(null)}
        />
      )}
    </div>
  )
}
