import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { errorMessage } from '../../api/client'
import { charactersApi, templatesApi } from '../../api/endpoints'
import type { CampaignCharacter } from '../../api/types'
import { useToast } from '../../toast'
import { IconCheck, IconClose } from '../Icons'
import { Modal } from '../Modal'

export const getInitials = (name: string | null | undefined) =>
  name
    ? name
        .split(' ')
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
    : '?'

/** RF-P01: o jogador vincula uma das próprias fichas à campanha. */
export function AddCharModal({ campaignId, onClose }: { campaignId: string; onClose: () => void }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<string | null>(null)
  const templates = useQuery({ queryKey: ['templates'], queryFn: templatesApi.list })

  const add = useMutation({
    mutationFn: (templateId: string) => charactersApi.create(campaignId, { templateId }),
    onSuccess: async () => {
      // RF-P02: a entrada já preenche o inventário com os itens iniciais.
      await queryClient.invalidateQueries({ queryKey: ['campaign', campaignId, 'characters'] })
      onClose()
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  return (
    <Modal onClose={onClose} className="cc-modal-backdrop">
      <div className="cc-modal">
        <div className="cc-modal-header">
          <span className="cc-modal-title">Escolher ficha</span>
          <button className="dice-close-btn" onClick={onClose}>
            <IconClose />
          </button>
        </div>

        {templates.isPending ? (
          <div className="chars-loading" style={{ padding: '2rem 0' }}>
            Carregando fichas...
          </div>
        ) : templates.isError ? (
          <div className="cc-empty">{errorMessage(templates.error)}</div>
        ) : templates.data.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem', padding: '1rem 0' }}>
            Você não tem fichas criadas. <Link to="/characters/new">Criar uma ficha</Link>.
          </div>
        ) : (
          <div className="cc-template-list">
            {templates.data.map((t) => (
              <button
                key={t.id}
                className={`cc-template-item ${selected === t.id ? 'selected' : ''}`}
                onClick={() => setSelected(t.id)}
              >
                <div className="cc-template-portrait">
                  {t.portraitUrl ? <img src={t.portraitUrl} alt={t.name} /> : <span>{getInitials(t.name)}</span>}
                </div>
                <div className="cc-template-info">
                  <div className="cc-template-name">{t.name}</div>
                  {t.systemName && <div className="cc-template-sub">{t.systemName}</div>}
                </div>
                {selected === t.id && <span className="cc-template-check"><IconCheck /></span>}
              </button>
            ))}
          </div>
        )}

        <div className="cc-modal-footer">
          <button className="btn btn-primary" onClick={() => selected && add.mutate(selected)} disabled={!selected || add.isPending}>
            {add.isPending ? 'Adicionando...' : 'Confirmar'}
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  )
}

/** RF-P04: dono ou Mestre ajustam o PV atual (0..máx.) e as notas de sessão. */
export function EditCharModal({ cc, onClose }: { cc: CampaignCharacter; onClose: () => void }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [hp, setHp] = useState(String(cc.currentHp ?? cc.maxHp ?? ''))
  const [notes, setNotes] = useState(cc.notes ?? '')

  const save = useMutation({
    mutationFn: () =>
      charactersApi.update(cc.campaignId, cc.id, { currentHp: hp !== '' ? Number(hp) : null, notes: notes || null }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['campaign', cc.campaignId, 'characters'] })
      await queryClient.invalidateQueries({ queryKey: ['campaign', cc.campaignId, 'character', cc.id] })
      onClose()
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  return (
    <Modal onClose={onClose} className="cc-modal-backdrop">
      <div className="cc-modal">
        <div className="cc-modal-header">
          <span className="cc-modal-title">{cc.characterDisplayName}</span>
          <button className="dice-close-btn" onClick={onClose}>
            <IconClose />
          </button>
        </div>

        <div className="form-group">
          <label className="form-label">
            PV Atual {cc.maxHp != null && <span className="form-label-optional">/ {cc.maxHp} máx.</span>}
          </label>
          <input
            type="number"
            className="form-input"
            value={hp}
            onChange={(e) => setHp(e.target.value)}
            min={0}
            max={cc.maxHp ?? undefined}
          />
        </div>

        <div className="form-group">
          <label className="form-label">
            Anotações de Sessão <span className="form-label-optional">(opcional)</span>
          </label>
          <textarea
            className="form-input form-textarea"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Condições, buffs, lembretes..."
          />
        </div>

        <div className="cc-modal-footer">
          <button className="btn btn-primary" onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending ? 'Salvando...' : 'Salvar'}
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  )
}
