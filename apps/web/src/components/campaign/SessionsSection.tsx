import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { errorMessage } from '../../api/client'
import { sessionsApi } from '../../api/endpoints'
import type { Campaign, Session } from '../../api/types'
import { useToast } from '../../toast'
import { IconCalendar, IconCheck, IconClose, IconGrid, IconMap, IconPlay, IconPlus } from '../Icons'
import { Modal } from '../Modal'

const STATUS_LABELS: Record<Session['status'], string> = { scheduled: 'Agendada', active: 'Em andamento', ended: 'Encerrada' }

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** ISO → valor de `<input type="datetime-local">` no fuso local (o legado usava UTC e deslocava a hora). */
const toLocalInput = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function SessionModal({ campaignId, session, onClose }: { campaignId: string; session: Session | null; onClose: () => void }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [title, setTitle] = useState(session?.title ?? '')
  const [summary, setSummary] = useState(session?.summary ?? '')
  const [scheduledAt, setScheduledAt] = useState(toLocalInput(session?.scheduledAt ?? null))

  const save = useMutation({
    mutationFn: () => {
      const body = {
        title: title.trim() || null,
        summary: summary.trim() || null,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
      }
      return session ? sessionsApi.update(campaignId, session.id, body) : sessionsApi.create(campaignId, body)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['campaign', campaignId, 'sessions'] })
      onClose()
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  return (
    <Modal onClose={onClose} className="cc-modal-backdrop">
      <div className="cc-modal">
        <div className="cc-modal-header">
          <span className="cc-modal-title">{session ? 'Editar sessão' : 'Nova sessão'}</span>
          <button className="dice-close-btn" onClick={onClose}>
            <IconClose />
          </button>
        </div>

        <div className="form-group">
          <label className="form-label">
            Título <span className="form-label-optional">(opcional)</span>
          </label>
          <input className="form-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex: A Chegada em Barovia" />
        </div>

        <div className="form-group">
          <label className="form-label">
            Data e Hora <span className="form-label-optional">(opcional)</span>
          </label>
          <input type="datetime-local" className="form-input" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
        </div>

        <div className="form-group">
          <label className="form-label">
            Resumo <span className="form-label-optional">(opcional)</span>
          </label>
          <textarea
            className="form-input form-textarea"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="O que aconteceu nesta sessão..."
          />
        </div>

        <div className="cc-modal-footer">
          <button className="btn btn-primary" onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? 'Salvando...' : session ? 'Salvar' : 'Criar sessão'}
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  )
}

type Action = 'start' | 'end' | 'remove'

export function SessionsSection({ campaign, readOnly }: { campaign: Campaign; readOnly: boolean }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [modal, setModal] = useState<{ session: Session | null } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const cid = campaign.id
  const sessions = useQuery({ queryKey: ['campaign', cid, 'sessions'], queryFn: () => sessionsApi.list(cid) })

  // RN-06: as regras de status são da API; aqui só repassamos o erro (ex.: já há sessão ativa).
  const act = useMutation({
    mutationFn: ({ s, action }: { s: Session; action: Action }): Promise<unknown> =>
      action === 'start' ? sessionsApi.start(cid, s.id) : action === 'end' ? sessionsApi.end(cid, s.id) : sessionsApi.remove(cid, s.id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['campaign', cid, 'sessions'] }),
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })
  const acting = (s: Session) => act.isPending && act.variables?.s.id === s.id

  const canManage = campaign.isOwner && !readOnly
  // RN-03: em hiato só a criação de sessão é bloqueada.
  const canCreate = canManage && campaign.status !== 'on_hiatus'
  const list = sessions.data ?? []

  return (
    <div className="char-detail-section">
      <div className="char-form-section-header">
        <div className="char-detail-section-title">Sessões ({list.length})</div>
        {canCreate && (
          <button className="btn btn-primary btn-sm" onClick={() => setModal({ session: null })}>
            <IconPlus /> Nova sessão
          </button>
        )}
      </div>

      {sessions.isPending ? (
        <div className="chars-loading" style={{ padding: '1.5rem 0' }}>
          Carregando sessões...
        </div>
      ) : sessions.isError ? (
        <div className="cc-empty">{errorMessage(sessions.error)}</div>
      ) : list.length === 0 ? (
        <div className="cc-empty">
          <p>Nenhuma sessão criada ainda.</p>
          {canCreate && (
            <button className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }} onClick={() => setModal({ session: null })}>
              Criar primeira sessão
            </button>
          )}
        </div>
      ) : (
        <div className="session-list">
          {list.map((s) => (
            <div key={s.id} className={`session-card session-card-${s.status}`}>
              <div className="session-card-left">
                <div className="session-number">#{s.sessionNumber}</div>
              </div>
              <div className="session-card-body">
                <div className="session-card-top">
                  <span className="session-title">{s.title || `Sessão ${s.sessionNumber}`}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {s.status === 'active' && s.attendeeCount > 0 && (
                      <span className="session-attendee-badge">
                        {s.attendeeCount} {s.attendeeCount === 1 ? 'presente' : 'presentes'}
                      </span>
                    )}
                    <span className={`session-badge session-badge-${s.status}`}>{STATUS_LABELS[s.status]}</span>
                  </div>
                </div>
                <div className="session-meta">
                  {s.status === 'scheduled' && s.scheduledAt && (
                    <span>
                      <IconCalendar /> {formatDate(s.scheduledAt)}
                    </span>
                  )}
                  {s.status === 'active' && s.startedAt && (
                    <span>
                      <IconPlay /> Iniciada em {formatDate(s.startedAt)}
                    </span>
                  )}
                  {s.status === 'ended' && s.endedAt && (
                    <span>
                      <IconCheck /> {formatDate(s.endedAt)}
                      {s.durationMin != null ? ` · ${s.durationMin} min` : ''}
                    </span>
                  )}
                </div>
                {s.summary && <p className="session-summary">{s.summary}</p>}
              </div>
              <div className="session-card-actions">
                {s.status === 'active' && (
                  <Link to={`/campaigns/${cid}/sessions/${s.id}/board`} className="btn btn-primary btn-sm">
                    <IconGrid /> Tabuleiro
                  </Link>
                )}
                {s.status === 'scheduled' && campaign.isOwner && (
                  <Link to={`/campaigns/${cid}/sessions/${s.id}/board`} className="btn btn-secondary btn-sm">
                    <IconMap /> Preparar
                  </Link>
                )}
              </div>
              {canManage && (
                <div className="session-card-actions">
                  {s.status === 'scheduled' && (
                    <button className="btn btn-primary btn-sm" onClick={() => act.mutate({ s, action: 'start' })} disabled={acting(s)}>
                      {acting(s) ? '...' : 'Iniciar'}
                    </button>
                  )}
                  {s.status === 'active' && (
                    <button className="btn btn-danger btn-sm" onClick={() => act.mutate({ s, action: 'end' })} disabled={acting(s)}>
                      {acting(s) ? '...' : 'Encerrar'}
                    </button>
                  )}
                  {s.status !== 'active' && (
                    <>
                      <button className="btn btn-ghost btn-sm" onClick={() => setModal({ session: s })} disabled={acting(s)}>
                        Editar
                      </button>
                      <button
                        className={`btn btn-sm ${confirmDelete === s.id ? 'btn-primary' : 'btn-danger'}`}
                        disabled={acting(s)}
                        onClick={() => {
                          if (confirmDelete !== s.id) return setConfirmDelete(s.id)
                          setConfirmDelete(null)
                          act.mutate({ s, action: 'remove' })
                        }}
                      >
                        {acting(s) ? '...' : confirmDelete === s.id ? 'Confirmar exclusão' : 'Excluir'}
                      </button>
                      {confirmDelete === s.id && (
                        <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(null)}>
                          Cancelar
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {modal && <SessionModal campaignId={cid} session={modal.session} onClose={() => setModal(null)} />}
    </div>
  )
}
