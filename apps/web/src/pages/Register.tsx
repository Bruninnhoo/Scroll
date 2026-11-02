import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError, errorMessage } from '../api/client'
import { useAuth } from '../auth'
import { IconArrowRight, Logo } from '../components/Icons'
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
      !form.inviteCode && 'Informe o código de convite.',
      !form.username && 'Escolha um nome de usuário.',
    ].filter((m): m is string => !!m)
    setErrors(missing)
    if (!missing.length) setStep(2)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const missing = [
      !form.email && 'Informe seu e-mail.',
      !form.password && 'Escolha uma senha.',
    ].filter((m): m is string => !!m)
    if (missing.length) return setErrors(missing)

    setLoading(true)
    try {
      await register(form)
      toast.success('Conta criada', 'Agora é montar a mesa ou entrar numa com o código do Mestre.')
      navigate('/dashboard')
    } catch (err) {
      const msgs = messagesOf(err)
      setErrors(msgs)
      toast.error('Não foi possível criar a conta', msgs[0])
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
        <aside className="forge-sidebar forge-sidebar--photo">
          <div className="forge-step-indicator">
            <div className="step-dot active">
              <span className="step-number">1</span>
              <span className="step-label">Convite</span>
            </div>
            <div className="step-line" />
            <div className={`step-dot ${step === 2 ? 'active' : ''}`}>
              <span className="step-number">2</span>
              <span className="step-label">Conta</span>
            </div>
          </div>
          <p className="forge-sidebar-line">Gratuito e por convite. O código vem de quem já joga no Scrollforge.</p>
        </aside>

        <div className="forge-main">
          <div className="forge-main-window">
            <div className="forge-main-track" style={{ transform: `translateX(${step === 1 ? '0%' : '-50%'})` }}>
              <div className="forge-step-slide" aria-hidden={step !== 1}>
                <header className="forge-header">
                  {brand}
                  <h1 className="forge-title">Criar conta</h1>
                  <p className="forge-desc">
                    O cadastro precisa de um código <strong>INV-XXXXXX</strong>. Peça a quem já joga: ele gera o código em
                    “Convite de cadastro” e o código vale por 1 hora.
                  </p>
                </header>
                <div className="forge-form">
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-invite">
                      Código de convite
                    </label>
                    <input
                      id="reg-invite"
                      type="text"
                      className="form-input forge-input"
                      placeholder="INV-A3F8K2"
                      autoComplete="off"
                      spellCheck={false}
                      value={form.inviteCode}
                      onChange={set('inviteCode')}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-username">
                      Nome de usuário
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      className="form-input forge-input"
                      placeholder="Ex.: valerius"
                      value={form.username}
                      onChange={set('username')}
                      autoComplete="username"
                    />
                  </div>
                  {step === 1 && errorBox}
                  <button type="button" className="btn btn-primary btn-full forge-btn" onClick={nextStep}>
                    Continuar
                    <IconArrowRight />
                  </button>
                </div>
              </div>

              <div className="forge-step-slide" aria-hidden={step !== 2}>
                <header className="forge-header">
                  {brand}
                  <h1 className="forge-title">Quase lá</h1>
                  <p className="forge-desc">E-mail e senha para entrar nas próximas vezes.</p>
                </header>
                <form onSubmit={handleSubmit} className="forge-form">
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-email">
                      E-mail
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
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-password">
                      Senha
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
                      {loading ? 'Criando…' : 'Criar conta'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
          <footer className="forge-footer">
            Já tem conta? <Link to="/login">Entrar</Link>
          </footer>
        </div>
      </div>
    </div>
  )
}
