import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { inviteCodesApi } from '../api/inviteCodes';

/**
 * Formata uma string ISO de data/hora para "HH:MM" no horário local do browser.
 * @param {string} isoString
 * @returns {string}
 */
function formatExpiryTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Modal de geração de convite.
 *
 * Props:
 *   isOpen   {boolean}
 *   onClose  {() => void}
 */
export function InviteCodeModal({ isOpen, onClose }) {
  const [code, setCode]           = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [copied, setCopied]       = useState(false);

  // Fecha com Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  // Limpa estado interno ao fechar
  useEffect(() => {
    if (!isOpen) {
      setCode(null);
      setExpiresAt(null);
      setError('');
      setCopied(false);
      setLoading(false);
    }
  }, [isOpen]);

  const handleGenerate = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await inviteCodesApi.generate();
      const data = res.data;
      setCode(data.code);
      setExpiresAt(data.expires_at);
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        'Não foi possível gerar o código. Tente novamente.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleCopy = useCallback(async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback legado para navegadores sem clipboard API
      const el = document.createElement('textarea');
      el.value = code;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [code]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="invite-modal-backdrop"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-modal-title"
    >
      <div className="invite-modal">

        {/* Cabeçalho */}
        <div className="invite-modal-header">
          <span id="invite-modal-title" className="invite-modal-title">
            Convite de Acesso
          </span>
          <button
            className="invite-modal-close"
            onClick={onClose}
            aria-label="Fechar"
          >
            ✕
          </button>
        </div>

        {/* Corpo */}
        <div className="invite-modal-body">
          {!code ? (
            /* Estado inicial */
            <div className="invite-modal-intro">
              <div className="invite-modal-rune" aria-hidden="true">ᚱ</div>
              <p className="invite-modal-desc">
                Compartilhe um código de convite com alguém que queira entrar no Scrollforge.
              </p>
              <p className="invite-modal-desc">
                O código é válido por <strong>1 hora</strong> e pode ser usado por qualquer número
                de pessoas durante esse período.
              </p>
              <p className="invite-modal-desc">
                Você pode gerar quantos códigos quiser.
              </p>

              {error && (
                <p className="invite-modal-error" role="alert">{error}</p>
              )}

              <button
                className="btn btn-primary btn-full invite-modal-generate-btn"
                onClick={handleGenerate}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="invite-spinner" aria-hidden="true" />
                    Gerando...
                  </>
                ) : (
                  'Gerar Código'
                )}
              </button>
            </div>
          ) : (
            /* Estado com código gerado */
            <div className="invite-modal-result">
              <p className="invite-modal-result-label">Código gerado</p>

              <div className="invite-code-display" aria-label={`Código de convite: ${code}`}>
                {code}
              </div>

              <p className="invite-modal-expiry">
                Válido até <strong>{formatExpiryTime(expiresAt)}</strong>
              </p>

              {error && (
                <p className="invite-modal-error" role="alert">{error}</p>
              )}

              <div className="invite-modal-actions">
                <button
                  className={`btn invite-copy-btn ${copied ? 'invite-copy-btn--copied' : 'btn-secondary'}`}
                  onClick={handleCopy}
                  disabled={copied}
                >
                  {copied ? 'Copiado!' : 'Copiar Código'}
                </button>

                <button
                  className="btn btn-ghost invite-regen-btn"
                  onClick={handleGenerate}
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="invite-spinner invite-spinner--dark" aria-hidden="true" />
                      Gerando...
                    </>
                  ) : (
                    'Gerar Novo Código'
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>,
    document.body
  );
}
