import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { errorMessage } from '../api/client'
import { inviteCodesApi } from '../api/endpoints'
import { IconClose, IconKey } from './Icons'
import { Modal } from './Modal'

const hhmm = (iso: string | Date) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** RF-A02: código de convite de registro, válido por 1 h. Montado só enquanto aberto. */
export function InviteCodeModal({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const generate = useMutation({ mutationFn: inviteCodesApi.create })
  const invite = generate.data
  const error = generate.error ? errorMessage(generate.error) : null

  const copy = async () => {
    if (!invite) return
    await navigator.clipboard.writeText(invite.code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const spinner = (dark = false) => (
    <>
      <span className={`invite-spinner ${dark ? 'invite-spinner--dark' : ''}`} aria-hidden="true" />
      Gerando...
    </>
  )

  return (
    <Modal onClose={onClose} className="invite-modal-backdrop" labelledBy="invite-modal-title">
      <div className="invite-modal">
        <div className="invite-modal-header">
          <span id="invite-modal-title" className="invite-modal-title">
            Convite de cadastro
          </span>
          <button className="invite-modal-close" onClick={onClose} aria-label="Fechar">
            <IconClose />
          </button>
        </div>

        <div className="invite-modal-body">
          {!invite ? (
            <div className="invite-modal-intro">
              <div className="invite-modal-rune" aria-hidden="true">
                <IconKey />
              </div>
              <p className="invite-modal-desc">
                Gere um código para alguém criar conta no Scrollforge. Ele vale por 1 hora.
              </p>
              <p className="invite-modal-desc">
                O código é válido por <strong>1 hora</strong> e pode ser usado por qualquer número de pessoas durante
                esse período.
              </p>
              <p className="invite-modal-desc">Você pode gerar quantos códigos quiser.</p>
              {error && (
                <p className="invite-modal-error" role="alert">
                  {error}
                </p>
              )}
              <button
                className="btn btn-primary btn-full invite-modal-generate-btn"
                onClick={() => generate.mutate()}
                disabled={generate.isPending}
              >
                {generate.isPending ? spinner() : 'Gerar código'}
              </button>
            </div>
          ) : (
            <div className="invite-modal-result">
              <p className="invite-modal-result-label">Código gerado</p>
              <div className="invite-code-display" aria-label={`Código de convite: ${invite.code}`}>
                {invite.code}
              </div>
              <p className="invite-modal-expiry">
                Válido até <strong>{hhmm(invite.expiresAt)}</strong>
              </p>
              {error && (
                <p className="invite-modal-error" role="alert">
                  {error}
                </p>
              )}
              <div className="invite-modal-actions">
                <button
                  className={`btn invite-copy-btn ${copied ? 'invite-copy-btn--copied' : 'btn-secondary'}`}
                  onClick={copy}
                  disabled={copied}
                >
                  {copied ? 'Copiado!' : 'Copiar código'}
                </button>
                <button
                  className="btn btn-ghost invite-regen-btn"
                  onClick={() => generate.mutate()}
                  disabled={generate.isPending}
                >
                  {generate.isPending ? spinner(true) : 'Gerar Novo Código'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
