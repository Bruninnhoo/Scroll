import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { markRecent } from '../recent'
import { templatesApi } from '../api/endpoints'
import { errorMessage } from '../api/client'
import { initials } from '../components/characters/initials'
import { SheetPlate, SheetText, SheetTile } from '../components/characters/SheetPlate'
import { ConfirmModal } from '../components/ConfirmModal'
import { IconArrowRight, IconEdit, IconTrash } from '../components/Icons'
import { LoadingScreen } from '../components/Layout'
import { GROUP_LABELS } from '../components/StatsGrid'
import { useRpgSystems } from '../hooks/useRpgSystems'
import { useToast } from '../toast'

const show = (v: unknown) => (v === undefined || v === null || v === '' ? '—' : String(v))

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
  const definitions = [...(systems?.find((s) => s.id === template.systemId)?.attributeDefinitions ?? [])].sort(
    (a, b) => a.position - b.position,
  )
  const values = template.attributeValues
  // O nome já é o título da prancha.
  const basics = definitions.filter((d) => d.group === 'basic' && d.key !== 'name')
  const tileGroups = (['ability_scores', 'combat'] as const)
    .map((group) => ({ group, defs: definitions.filter((d) => d.group === group) }))
    .filter((g) => g.defs.length)

  return (
    <div className="sheet-page">
      <div className="container">
        <div className="sheet-bar">
          <Link to="/characters" className="btn btn-ghost btn-sm">
            <span className="icon-flip">
              <IconArrowRight />
            </span>
            Fichas
          </Link>
          <div className="sheet-bar-actions">
            <Link to={`/characters/${id}/edit`} className="btn btn-secondary btn-sm">
              <IconEdit /> Editar
            </Link>
            <button className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(true)}>
              <IconTrash /> Deletar
            </button>
          </div>
        </div>

        <SheetPlate
          side={
            <>
              <div className="sheet-portrait">
                {template.portraitUrl ? <img src={template.portraitUrl} alt="" /> : <span>{initials(template.name)}</span>}
              </div>
              <div>
                <h1 className="sheet-name">{template.name}</h1>
                {template.systemName && <span className="sheet-system">{template.systemName}</span>}
              </div>
              {basics.length > 0 && (
                <dl className="sheet-basics">
                  {basics.map((d) => (
                    <div key={d.key} className="sheet-basic">
                      <dt>{d.label}</dt>
                      <dd>{show(values[d.key])}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </>
          }
          groups={tileGroups.map(({ group, defs }) => ({
            title: GROUP_LABELS[group],
            cols: group === 'ability_scores' ? 6 : 4,
            tiles: defs.map((d) => {
              const v = values[d.key]
              const empty = v === undefined || v === null || v === ''
              return (
                <SheetTile key={d.key} label={d.label}>
                  <span className={`sheet-tile-value${empty ? ' is-empty' : ''}`}>{show(v)}</span>
                </SheetTile>
              )
            }),
          }))}
          texts={
            <>
              <SheetText title="História" empty={!template.backstory}>
                {template.backstory ? <p className="sheet-text-body">{template.backstory}</p> : 'Sem história registrada.'}
              </SheetText>
              <SheetText title="Anotações" empty={!template.notes}>
                {template.notes ? <p className="sheet-text-body">{template.notes}</p> : 'Sem anotações.'}
              </SheetText>
            </>
          }
        />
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
