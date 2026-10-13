import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { markRecent } from '../recent'
import { templatesApi } from '../api/endpoints'
import { errorMessage } from '../api/client'
import { initials } from '../components/characters/initials'
import { ConfirmModal } from '../components/ConfirmModal'
import { LoadingScreen } from '../components/Layout'
import { StatsGrid } from '../components/StatsGrid'
import { useRpgSystems } from '../hooks/useRpgSystems'
import { useToast } from '../toast'

export function CharacterDetail() {
  const { id = '' } = useParams()
  useEffect(() => markRecent('template', id), [id])
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const { data: template, error } = useQuery({ queryKey: ['template', id], queryFn: () => templatesApi.get(id) })
  const { data: systems } = useRpgSystems()

  useEffect(() => {
    if (!error) return
    toast.error('Erro', errorMessage(error))
    navigate('/characters', { replace: true })
  }, [error, toast, navigate])

  const remove = useMutation({
    mutationFn: () => templatesApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['templates'] })
      toast.success('Ficha Removida', 'O personagem foi deletado.')
      navigate('/characters')
    },
    onError: (err) => {
      toast.error('Erro', errorMessage(err))
      setConfirmDelete(false)
    },
  })

  if (!template) return <LoadingScreen label="Consultando o grimório..." />

  // doc 05 §1.3: a ficha é lida pelas definições do sistema, não por chaves D&D fixas.
  const definitions = systems?.find((s) => s.id === template.systemId)?.attributeDefinitions ?? []

  return (
    <div className="chars-page">
      <div className="container">
        <div className="chars-header">
          <Link to="/characters" className="btn btn-ghost">
            ← Fichas
          </Link>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <Link to={`/characters/${id}/edit`} className="btn btn-secondary btn-sm">
              Editar Ficha
            </Link>
            <button className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(true)}>
              Deletar
            </button>
          </div>
        </div>

        <div className="char-detail-hero">
          <div className="char-detail-portrait">
            {template.portraitUrl ? (
              <img src={template.portraitUrl} alt={template.name} />
            ) : (
              <span className="char-detail-initials">{initials(template.name)}</span>
            )}
          </div>
          <div className="char-detail-meta">
            <h1 className="char-detail-name">{template.name}</h1>
            {template.systemName && <p className="char-detail-subtitle">{template.systemName}</p>}
          </div>
        </div>

        <StatsGrid definitions={definitions} values={template.attributeValues} />

        {(template.backstory || template.notes) && (
          <div className="char-detail-section">
            <div className="char-detail-section-title">História & Anotações</div>
            {template.backstory && (
              <div className="char-text-block">
                <div className="char-text-label">Backstory</div>
                <p className="char-text-content">{template.backstory}</p>
              </div>
            )}
            {template.notes && (
              <div className="char-text-block" style={{ marginTop: '1rem' }}>
                <div className="char-text-label">Anotações</div>
                <p className="char-text-content">{template.notes}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {confirmDelete && (
        <ConfirmModal
          title="Deletar ficha?"
          message={
            <>
              <strong style={{ color: 'var(--text-bright)' }}>{template.name}</strong> será removida permanentemente.
            </>
          }
          confirmLabel={remove.isPending ? 'Deletando...' : 'Confirmar exclusão'}
          danger
          busy={remove.isPending}
          onConfirm={() => remove.mutate()}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </div>
  )
}
