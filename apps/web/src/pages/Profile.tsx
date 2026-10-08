import { useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError, errorMessage } from '../api/client'
import { authApi, uploadImage } from '../api/endpoints'
import { useAuth, useUser } from '../auth'
import { ConfirmModal } from '../components/ConfirmModal'
import { useToast } from '../toast'

const formatDate = (date: string | Date) =>
  new Date(date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })

export function Profile() {
  const user = useUser()
  const { updateProfile, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)

  const initial = { username: user.username, email: user.email, password: '', currentPassword: '' }
  const [form, setForm] = useState(initial)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState(user.avatarUrl)
  const [errors, setErrors] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }))
    setErrors([])
  }

  // RN-10: trocar email ou senha exige a senha atual.
  const changingCredentials = form.email !== user.email || form.password.length > 0

  const pickAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarFile(file)
    setAvatarPreview(URL.createObjectURL(file))
    e.target.value = ''
  }

  const reset = () => {
    setForm(initial)
    setAvatarFile(null)
    setAvatarPreview(user.avatarUrl)
    setErrors([])
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (changingCredentials && !form.currentPassword) {
      return setErrors(['Para alterar e-mail ou senha, informe a senha atual.'])
    }

    // Só os campos alterados vão para a API.
    const payload: Parameters<typeof updateProfile>[0] = {}
    if (form.username !== user.username) payload.username = form.username
    if (form.email !== user.email) payload.email = form.email
    if (form.password) payload.password = form.password
    if (changingCredentials) payload.currentPassword = form.currentPassword
    if (!avatarFile && !Object.keys(payload).length) {
      return toast.info('Sem Alterações', 'Nenhum campo foi modificado.')
    }

    setSaving(true)
    try {
      if (avatarFile) payload.avatarKey = await uploadImage(avatarFile, 'avatars', user.avatarKey)
      await updateProfile(payload)
      setAvatarFile(null)
      setForm((prev) => ({ ...prev, password: '', currentPassword: '' }))
      toast.success('Pergaminho Atualizado', 'Suas informações foram salvas com sucesso.')
    } catch (err) {
      setErrors(err instanceof ApiError && err.details ? Object.values(err.details).flat() : [errorMessage(err)])
    } finally {
      setSaving(false)
    }
  }

  const deleteAccount = async () => {
    setDeleting(true)
    try {
      await authApi.deleteMe()
      logout()
      navigate('/', { replace: true })
    } catch {
      toast.error('Erro', 'Não foi possível deletar a conta. Tente novamente.')
      setDeleteOpen(false)
      setDeleting(false)
    }
  }

  return (
    <div className="profile-page">
      <div className="container">
        <div className="profile-header">
          <p className="profile-overline">Configurações</p>
          <h1 className="profile-heading">Meu Pergaminho</h1>
        </div>

        <div className="profile-grid">
          <div className="profile-avatar-card">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              style={{ display: 'none' }}
              onChange={pickAvatar}
            />
            <button
              type="button"
              className="profile-avatar-large profile-avatar-clickable"
              onClick={() => fileRef.current?.click()}
              title="Clique para trocar a foto"
            >
              {avatarPreview ? (
                <img src={avatarPreview} alt={user.username} />
              ) : (
                <span className="profile-avatar-initials">{user.username.slice(0, 2).toUpperCase()}</span>
              )}
              <div className="profile-avatar-overlay">📷</div>
            </button>
            <div className="profile-username">{user.username}</div>
            <div className="profile-email-display">{user.email}</div>
            <div className="profile-member-since">
              Aventureiro desde
              <br />
              {formatDate(user.createdAt)}
            </div>
            <button className="btn btn-danger btn-sm profile-delete-btn" onClick={() => setDeleteOpen(true)}>
              Deletar Conta
            </button>
          </div>

          <div className="profile-form-section">
            <div className="profile-section-title">Atualizar Informações</div>
            {errors.length > 0 && (
              <div className="auth-error" style={{ marginBottom: '1.25rem' }}>
                {errors.map((e) => (
                  <div key={e}>{e}</div>
                ))}
              </div>
            )}

            <form className="profile-form" onSubmit={handleSubmit} noValidate>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="p-username">
                    Nome de Aventureiro
                  </label>
                  <input
                    id="p-username"
                    type="text"
                    className="form-input"
                    value={form.username}
                    onChange={set('username')}
                    autoComplete="username"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="p-email">
                    Endereço de Pergaminho
                  </label>
                  <input
                    id="p-email"
                    type="email"
                    className="form-input"
                    value={form.email}
                    onChange={set('email')}
                    autoComplete="email"
                  />
                </div>
              </div>

              <div className="rune-divider" style={{ margin: '0.5rem 0' }}>
                <span className="rune-divider-symbol">ᛁ</span>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="p-password">
                  Nova Runa Secreta
                </label>
                <input
                  id="p-password"
                  type="password"
                  className="form-input"
                  placeholder="Deixe em branco para manter"
                  value={form.password}
                  onChange={set('password')}
                  autoComplete="new-password"
                />
              </div>

              {changingCredentials && (
                <>
                  <div className="credential-change-notice">
                    ᛟ Para alterar e-mail ou senha, confirme sua runa atual abaixo.
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="p-current">
                      Runa Atual (confirmação)
                    </label>
                    <input
                      id="p-current"
                      type="password"
                      className="form-input"
                      placeholder="••••••••"
                      value={form.currentPassword}
                      onChange={set('currentPassword')}
                      autoComplete="current-password"
                    />
                  </div>
                </>
              )}

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Gravando Runas...' : 'Salvar Pergaminho'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={reset}>
                  Desfazer
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {deleteOpen && (
        <ConfirmModal
          title="Deletar Conta"
          message="Esta ação é permanente e não pode ser desfeita. Todos os seus dados serão apagados. Tem certeza?"
          confirmLabel={deleting ? 'Deletando...' : 'Sim, deletar minha conta'}
          danger
          busy={deleting}
          onConfirm={deleteAccount}
          onCancel={() => setDeleteOpen(false)}
        />
      )}
    </div>
  )
}
