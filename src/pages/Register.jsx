import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { RuneCanvas } from '../components/RuneCanvas';

export function Register() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    invite_code: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(false);

  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setErrors([]);
  };

  const nextStep = () => {
    const localErrors = [];
    if (step === 1) {
      if (!form.username) localErrors.push('Escolha seu nome de aventureiro.');
      if (!form.email) localErrors.push('Informe seu endereço de pergaminho (email).');
    }
    if (localErrors.length) { setErrors(localErrors); return; }
    setStep(2);
    setErrors([]);
  };

  const prevStep = () => setStep(1);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const localErrors = [];
    if (!form.password) localErrors.push('Sua runa secreta (senha) é necessária.');
    if (localErrors.length) { setErrors(localErrors); return; }

    setLoading(true);
    try {
      await register(form);
      toast.success('Saga Iniciada', 'Seu nome foi gravado nos anais de Scrollforge!');
      navigate('/dashboard');
    } catch (err) {
      const data = err.response?.data;
      let msgs = data?.errors || (data?.error ? [data.error] : ['A forja falhou. Verifique suas runas.']);
      setErrors(msgs);
      toast.error('Erro na Forja', msgs[0]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page forge-page">
      <RuneCanvas />

      <div className="forge-container">
        {/* Lado Esquerdo: Status da Criação */}
        <div className="forge-sidebar">
          <div className="forge-step-indicator">
            <div className={`step-dot ${step >= 1 ? 'active' : ''}`}>
              <span className="step-number">01</span>
              <span className="step-label">Identidade</span>
            </div>
            <div className="step-line"></div>
            <div className={`step-dot ${step >= 2 ? 'active' : ''}`}>
              <span className="step-number">02</span>
              <span className="step-label">Segurança</span>
            </div>
          </div>

          <div className="forge-preview">
            <div className="preview-card">
              <div className="preview-rune">ᛟ</div>
              <div className="preview-info">
                <span className="preview-label">Aventureiro</span>
                <span className="preview-value">{form.username || '---'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Lado Direito: Formulário */}
        <div className="forge-main">
          <div className="auth-card-top-line" />

          <div className="forge-main-window">
            <div className="forge-main-track" style={{ transform: `translateX(${step === 1 ? '0%' : '-50%'})` }}>

              {/* PASSO 1: IDENTIDADE */}
              <div className="forge-step-slide">
                <header className="forge-header">
                  <Link to="/" className="forge-logo">SCROLLFORGE</Link>
                  <h1 className="forge-title">Primeiro Passo</h1>
                  <p className="forge-desc">Como você será conhecido nas tavernas e reinos?</p>
                </header>

                <div className="forge-form">
                  <div className="form-group">
                    <label className="form-label">Nome de Aventureiro</label>
                    <input
                      name="username"
                      type="text"
                      className="form-input forge-input"
                      placeholder="Ex: Valerius, O Sábio"
                      value={form.username}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input
                      name="email"
                      type="email"
                      className="form-input forge-input"
                      placeholder="seu@email.com"
                      value={form.email}
                      onChange={handleChange}
                    />
                  </div>
                  <button type="button" className="btn btn-primary btn-full forge-btn" onClick={nextStep}>
                    Continuar Forjando →
                  </button>
                </div>
              </div>

              {/* PASSO 2: SEGURANÇA */}
              <div className="forge-step-slide">
                <header className="forge-header">
                  <Link to="/" className="forge-logo">SCROLLFORGE</Link>
                  <h1 className="forge-title">Toque Final</h1>
                  <p className="forge-desc">Proteja seu grimório com runas de alto nível.</p>
                </header>

                <form onSubmit={handleSubmit} className="forge-form">
                  <div className="form-group">
                    <label className="form-label">Código de Convite</label>
                    <input
                      name="invite_code"
                      type="text"
                      className="form-input forge-input"
                      placeholder="Ex: INV-A3F8K2"
                      value={form.invite_code}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Sua Senha (Runa Secreta)</label>
                    <div className="form-input-wrap">
                      <input
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        className="form-input forge-input"
                        placeholder="••••••••"
                        value={form.password}
                        onChange={handleChange}
                      />
                      <button
                        type="button"
                        className="form-input-eye"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      >
                        {showPassword ? (
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                          </svg>
                        ) : (
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  {errors.length > 0 && (
                    <div className="auth-error forge-error">
                      {errors.map((e, i) => <div key={i}>{e}</div>)}
                    </div>
                  )}

                  <div className="forge-actions">
                    <button type="button" className="btn btn-ghost" onClick={prevStep}>
                      ← Voltar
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
  );
}
