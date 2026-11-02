import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { useAuth } from '../auth'
import { Logo } from '../components/Icons'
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
      setError('Preencha e-mail e senha.')
      return
    }
    setLoading(true)
    try {
      await login(form)
      toast.success('Você entrou', 'Sua mesa continua de onde parou.')
      navigate('/dashboard')
    } catch (err) {
      const msg = errorMessage(err)
      setError(msg)
      toast.error('Não foi possível entrar', msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page forge-page">
      <div className="forge-container">
        <aside className="forge-sidebar forge-sidebar--photo">
          <p className="forge-sidebar-line">Campanhas, fichas e o tabuleiro da sua mesa, no mesmo lugar.</p>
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
                  <h1 className="forge-title">De volta à mesa</h1>
                  <p className="forge-desc">Entre com o e-mail e a senha da sua conta.</p>
                </header>

                <form onSubmit={handleSubmit} className="forge-form">
                  <div className="form-group">
                    <label className="form-label" htmlFor="login-email">
                      E-mail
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
                      Senha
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
                    {loading ? 'Entrando…' : 'Entrar'}
                  </button>
                </form>
              </div>
            </div>
          </div>
          <footer className="forge-footer">
            Ainda não tem conta? <Link to="/register">Criar conta com convite</Link>
          </footer>
        </div>
      </div>
    </div>
  )
}
