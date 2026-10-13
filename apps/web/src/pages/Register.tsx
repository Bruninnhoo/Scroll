import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, errorMessage } from '../api/client'
import { useAuth } from '../auth'
import { IconArrowRight, IconUser, Logo } from '../components/Icons'
import { PasswordInput } from '../components/PasswordInput'
import { useToast } from '../toast'

/** Mensagens de um 422 (C5: `details`) ou a mensagem única do erro. */
const messagesOf = (err: unknown) =>
  err instanceof ApiError && err.details ? Object.values(err.details).flat() : [errorMessage(err)]

export function Register() {
  const [step, setStep] = useState<1 | 2>(1)
  const [form, setForm] = useState({ username: '', email: '', password: '', inviteCode: '' })
  const [errors, setErrors] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const { register } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }))
    setErrors([])
  }

  const nextStep = () => {
    const missing = [
      !form.username && 'Escolha seu nome de aventureiro.',
      !form.email && 'Informe seu endereço de pergaminho (email).',
    ].filter((m): m is string => !!m)
    setErrors(missing)
    if (!missing.length) setStep(2)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const missing = [
      !form.inviteCode && 'Informe o código de convite.',
      !form.password && 'Sua runa secreta (senha) é necessária.',
    ].filter((m): m is string => !!m)
    if (missing.length) return setErrors(missing)

    setLoading(true)
    try {
      await register(form)
      toast.success('Saga Iniciada', 'Seu nome foi gravado nos anais de Scrollforge!')
      navigate('/dashboard')
    } catch (err) {
      const msgs = messagesOf(err)
      setErrors(msgs)
      toast.error('Erro na Forja', msgs[0])
    } finally {
      setLoading(false)
    }
  }

  const errorBox = errors.length > 0 && (
    <div className="auth-error forge-error">
      {errors.map((e) => (
        <div key={e}>{e}</div>
      ))}
    </div>
  )

  const brand = (
    <Link to="/" className="forge-logo">
      <Logo size={26} />
      Scrollforge
    </Link>
  )

  return (
    <div className="auth-page forge-page">
      <div className="forge-container">
        <aside className="forge-sidebar">
          <div className="forge-step-indicator">
            <div className="step-dot active">
              <span className="step-number">1</span>
              <span className="step-label">Identidade</span>
            </div>
            <div className="step-line" />
            <div className={`step-dot ${step === 2 ? 'active' : ''}`}>
              <span className="step-number">2</span>
              <span className="step-label">Segurança</span>
            </div>
          </div>
          <div className="forge-preview">
            <div className="preview-card">
              <div className="preview-rune">
                <IconUser />
              </div>
              <div className="preview-info">
                <span className="preview-label">Aventureiro</span>
                <span className="preview-value">{form.username || '---'}</span>
              </div>
            </div>
          </div>
        </aside>

        <div className="forge-main">
          <div className="forge-main-window">
            <div className="forge-main-track" style={{ transform: `translateX(${step === 1 ? '0%' : '-50%'})` }}>
              <div className="forge-step-slide" aria-hidden={step !== 1}>
                <header className="forge-header">
                  {brand}
                  <h1 className="forge-title">Primeiro Passo</h1>
                  <p className="forge-desc">Como você será conhecido nas tavernas e reinos?</p>
                </header>
                <div className="forge-form">
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-username">
                      Nome de Aventureiro
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      className="form-input forge-input"
                      placeholder="Ex: Valerius, O Sábio"
                      value={form.username}
                      onChange={set('username')}
                      autoComplete="username"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-email">
                      Email
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      className="form-input forge-input"
                      placeholder="seu@email.com"
                      value={form.email}
                      onChange={set('email')}
                      autoComplete="email"
                    />
                  </div>
                  {step === 1 && errorBox}
                  <button type="button" className="btn btn-primary btn-full forge-btn" onClick={nextStep}>
                    Continuar Forjando
                    <IconArrowRight />
                  </button>
                </div>
              </div>

              <div className="forge-step-slide" aria-hidden={step !== 2}>
                <header className="forge-header">
                  {brand}
                  <h1 className="forge-title">Toque Final</h1>
                  <p className="forge-desc">Proteja seu grimório com runas de alto nível.</p>
                </header>
                <form onSubmit={handleSubmit} className="forge-form">
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-invite">
                      Código de Convite
                    </label>
                    <input
                      id="reg-invite"
                      type="text"
                      className="form-input forge-input"
                      placeholder="Ex: INV-A3F8K2"
                      value={form.inviteCode}
                      onChange={set('inviteCode')}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-password">
                      Sua Senha (Runa Secreta)
                    </label>
                    <PasswordInput
                      id="reg-password"
                      className="form-input forge-input"
                      placeholder="••••••••"
                      value={form.password}
                      onChange={set('password')}
                      autoComplete="new-password"
                    />
                  </div>
                  {step === 2 && errorBox}
                  <div className="forge-actions">
                    <button type="button" className="btn btn-ghost" onClick={() => setStep(1)}>
                      Voltar
                    </button>
                    <button type="submit" className="btn btn-primary forge-btn-submit" disabled={loading}>
                      {loading ? 'Selando...' : 'Finalizar Forja'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
          <footer className="forge-footer">
            Já possui uma conta? <Link to="/login">Entrar</Link>
          </footer>
        </div>
      </div>
    </div>
  )
}
