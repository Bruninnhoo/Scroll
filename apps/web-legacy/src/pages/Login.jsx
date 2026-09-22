import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { RuneCanvas } from '../components/RuneCanvas';

export function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) {
      setError('Preencha todos os campos para continuar.');
      return;
    }

    setLoading(true);
    try {
      await login(form.email, form.password);
      toast.success('Portal Aberto', 'Bem-vindo de volta, aventureiro.');
      navigate('/dashboard');
    } catch (err) {
      const msg = err.response?.data?.error || 'Não foi possível abrir o portal. Tente novamente.';
      setError(msg);
      toast.error('Acesso Negado', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page forge-page">
      <RuneCanvas />

      <div className="forge-container">
        {/* Lado Esquerdo: Sidebar de Acesso */}
        <div className="forge-sidebar">
          <div className="forge-step-indicator">
            <div className="step-dot active">
              <span className="step-number">ᛉ</span>
              <span className="step-label">Acesso ao Portal</span>
            </div>
          </div>

          <div className="forge-preview">
            <div className="preview-card">
              <div className="preview-rune">ᛟ</div>
              <div className="preview-info">
                <span className="preview-label">Status do Portal</span>
                <span className="preview-value">Aguardando Credenciais</span>
              </div>
            </div>
          </div>
        </div>

        <div className="forge-main">
          <div className="auth-card-top-line" />

          <div className="forge-main-window">
            <div className="forge-main-track">
              <div className="forge-step-slide">
                <header className="forge-header">
                  <Link to="/" className="forge-logo">SCROLLFORGE</Link>
                  <h1 className="forge-title">Entrar no Portal</h1>
                  <p className="forge-desc">Insira suas runas de acesso para continuar sua jornada.</p>
                </header>

                <form onSubmit={handleSubmit} className="forge-form">
                  <div className="form-group">
                    <label className="form-label">Endereço de Pergaminho</label>
                    <input
                      name="email"
                      type="email"
                      className="form-input forge-input"
                      placeholder="seu@email.com"
                      value={form.email}
                      onChange={handleChange}
                      autoFocus
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Runa Secreta (Senha)</label>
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

                  {error && (
                    <div className="auth-error forge-error">
                      {error}
                    </div>
                  )}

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
  );
}
