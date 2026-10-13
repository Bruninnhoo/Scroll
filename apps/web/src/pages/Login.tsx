import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { useAuth } from '../auth'
import { IconKey, Logo } from '../components/Icons'
import { PasswordInput } from '../components/PasswordInput'
import { useToast } from '../toast'

export function Login() {
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }))
    setError('')
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.email || !form.password) {
      setError('Preencha todos os campos para continuar.')
      return
    }
    setLoading(true)
    try {
      await login(form)
      toast.success('Portal Aberto', 'Bem-vindo de volta, aventureiro.')
      navigate('/dashboard')
    } catch (err) {
      const msg = errorMessage(err)
      setError(msg)
      toast.error('Acesso Negado', msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page forge-page">
      <div className="forge-container">
        <aside className="forge-sidebar">
          <div className="forge-step-indicator">
            <div className="step-dot active">
              <span className="step-number">1</span>
              <span className="step-label">Acesso ao Portal</span>
            </div>
          </div>
          <div className="forge-preview">
            <div className="preview-card">
              <div className="preview-rune">
                <IconKey />
              </div>
              <div className="preview-info">
                <span className="preview-label">Status do Portal</span>
                <span className="preview-value">Aguardando Credenciais</span>
              </div>
            </div>
          </div>
        </aside>

        <div className="forge-main">
          <div className="forge-main-window">
            <div className="forge-main-track">
              <div className="forge-step-slide">
                <header className="forge-header">
                  <Link to="/" className="forge-logo">
                    <Logo size={26} />
                    Scrollforge
                  </Link>
                  <h1 className="forge-title">Entrar no Portal</h1>
                  <p className="forge-desc">Insira suas runas de acesso para continuar sua jornada.</p>
                </header>

                <form onSubmit={handleSubmit} className="forge-form">
                  <div className="form-group">
                    <label className="form-label" htmlFor="login-email">
                      Endereço de Pergaminho
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      className="form-input forge-input"
                      placeholder="seu@email.com"
                      value={form.email}
                      onChange={set('email')}
                      autoComplete="email"
                      autoFocus
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="login-password">
                      Runa Secreta (Senha)
                    </label>
                    <PasswordInput
                      id="login-password"
                      className="form-input forge-input"
                      placeholder="••••••••"
                      value={form.password}
                      onChange={set('password')}
                      autoComplete="current-password"
                    />
                  </div>
                  {error && <div className="auth-error forge-error">{error}</div>}
                  <button type="submit" className="btn btn-primary btn-full forge-btn-submit" disabled={loading}>
                    {loading ? 'Abrindo o Portal...' : 'Entrar'}
                  </button>
                </form>
              </div>
            </div>
          </div>
          <footer className="forge-footer">
            Ainda não tem uma conta? <Link to="/register">Forjar uma agora</Link>
          </footer>
        </div>
      </div>
    </div>
  )
}
