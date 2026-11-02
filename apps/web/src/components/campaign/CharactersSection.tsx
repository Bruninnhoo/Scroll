import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { errorMessage } from '../../api/client'
import { charactersApi } from '../../api/endpoints'
import type { Campaign, CampaignCharacter, CampaignImport } from '../../api/types'
import { useToast } from '../../toast'
import { ConfirmModal } from '../ConfirmModal'
import { EditCharModal, getInitials } from './CharacterModals'
import { InventoryPanel } from './InventoryPanel'
import { JournalPanel } from './JournalPanel'
import { IconBag, IconBook, IconEdit, IconPlus, IconTrash } from '../Icons'

/** RF-P06: barra de PV com cor por faixa. */
export function HpBar({ current, max }: { current: number | null; max: number | null }) {
  if (max == null) return null
  const value = current ?? max
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  const color =
    pct > 50
      ? 'var(--success)'
      : pct > 25
        ? 'var(--warning)'
        : 'var(--danger)'
  return (
    <div className="cc-hp-bar-wrap">
      <div className="cc-hp-bar-header">
        <span className="cc-hp-label">
          {value} / {max} PV
        </span>
      </div>
      <div className="cc-hp-bar-track">
        <div className="cc-hp-bar-fill" style={{ transform: `scaleX(${pct / 100})`, background: color }} />
      </div>
    </div>
  )
}

/** Estado vazio das abas do jogador que dependem da própria ficha. */
export function NoCharacter({ readOnly, onAdd }: { readOnly: boolean; onAdd: () => void }) {
  return (
    <div className="cc-empty">
      <p>Você ainda não adicionou uma ficha a esta campanha.</p>
      {!readOnly && (
        <button className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }} onClick={onAdd}>
          Adicionar minha ficha
        </button>
      )}
    </div>
  )
}

type Inspect = { cc: CampaignCharacter; panel: 'inventory' | 'journal' }

export function CharactersSection({
  campaign,
  characters,
  imports,
  loading,
  readOnly,
  onAdd,
}: {
  campaign: Campaign
  characters: CampaignCharacter[]
  imports: CampaignImport[]
  loading: boolean
  readOnly: boolean
  onAdd: () => void
}) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<CampaignCharacter | null>(null)
  const [removing, setRemoving] = useState<CampaignCharacter | null>(null)
  const [inspect, setInspect] = useState<Inspect | null>(null)
  const { isOwner } = campaign
  const hasMyChar = characters.some((c) => c.isMine)
  // A listagem não traz `ownerUsername` (só o detalhe); os membros da campanha já o têm.
  const usernameOf = (ownerId: string) => campaign.members?.find((m) => m.id === ownerId)?.username

  const remove = useMutation({
    mutationFn: (cc: CampaignCharacter) => charactersApi.remove(campaign.id, cc.id),
    onSuccess: async (_, cc) => {
      setRemoving(null)
      if (inspect?.cc.id === cc.id) setInspect(null)
      await queryClient.invalidateQueries({ queryKey: ['campaign', campaign.id, 'characters'] })
      toast.success('Ficha removida', 'A ficha foi removida da campanha.')
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  return (
    <div className="char-detail-section">
      <div className="char-form-section-header">
        <div className="char-detail-section-title">Fichas na campanha ({characters.length})</div>
        {!isOwner && !hasMyChar && !readOnly && (
          <button className="btn btn-primary btn-sm" onClick={onAdd}>
            <IconPlus /> Adicionar minha ficha
          </button>
        )}
      </div>

      {loading ? (
        <div className="chars-loading" style={{ padding: '1.5rem 0' }}>
          Carregando fichas...
        </div>
      ) : characters.length === 0 ? (
        <div className="cc-empty">
          <p>Nenhuma ficha adicionada ainda.</p>
          {!isOwner && !readOnly && (
            <button className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }} onClick={onAdd}>
              Adicionar minha ficha
            </button>
          )}
        </div>
      ) : (
        <div className="cc-grid">
          {characters.map((cc) => {
            const canEdit = cc.isMine || isOwner
            return (
              <div key={cc.id} className={`cc-card ${cc.isMine ? 'mine' : ''}`}>
                <div className="cc-card-portrait">
                  {cc.portraitUrl ? <img src={cc.portraitUrl} alt={cc.characterName} /> : <span>{getInitials(cc.characterName)}</span>}
                </div>
                <div className="cc-card-body">
                  <div className="cc-card-name">{cc.characterDisplayName}</div>
                  {isOwner && usernameOf(cc.ownerId) && <div className="cc-card-owner">{usernameOf(cc.ownerId)}</div>}
                  <HpBar current={cc.currentHp} max={cc.maxHp} />
                  {cc.notes && <p className="cc-card-notes">{cc.notes}</p>}
                </div>
                {canEdit && (
                  <div className="cc-card-actions">
                    {/* RN-08/RN-09: o Mestre consulta inventário e diário dos jogadores. */}
                    {isOwner && (
                      <>
                        <button className="cc-icon-btn" title="Inventário" aria-label="Inventário" onClick={() => setInspect({ cc, panel: 'inventory' })}>
                          <IconBag />
                        </button>
                        <button className="cc-icon-btn" title="Diário" aria-label="Diário" onClick={() => setInspect({ cc, panel: 'journal' })}>
                          <IconBook />
                        </button>
                      </>
                    )}
                    {!readOnly && (
                      <>
                        <button className="cc-icon-btn" title="Editar ficha" aria-label="Editar ficha" onClick={() => setEditing(cc)}>
                          <IconEdit />
                        </button>
                        <button className="cc-icon-btn danger" title="Remover ficha" aria-label="Remover ficha" onClick={() => setRemoving(cc)}>
                          <IconTrash />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {inspect && (
        <div className="char-detail-section" style={{ marginTop: '1.5rem' }}>
          <div className="char-form-section-header">
            <div className="char-detail-section-title">
              {inspect.panel === 'inventory' ? 'Inventário' : 'Diário'} — {inspect.cc.characterDisplayName}
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => setInspect(null)}>
              Fechar
            </button>
          </div>
          {inspect.panel === 'inventory' ? (
            <InventoryPanel
              key={inspect.cc.id}
              campaignId={campaign.id}
              characterId={inspect.cc.id}
              imports={imports}
              isGm={isOwner}
              readOnly={readOnly}
            />
          ) : (
            <JournalPanel
              key={inspect.cc.id}
              campaignId={campaign.id}
              characterId={inspect.cc.id}
              canWrite={inspect.cc.isMine && !readOnly}
            />
          )}
        </div>
      )}

      {editing && <EditCharModal cc={editing} onClose={() => setEditing(null)} />}
      {removing && (
        <ConfirmModal
          title="Remover ficha?"
          message={`"${removing.characterDisplayName}" sai da campanha junto com inventário e diário.`}
          confirmLabel="Remover"
          danger
          busy={remove.isPending}
          onConfirm={() => remove.mutate(removing)}
          onCancel={() => setRemoving(null)}
        />
      )}
    </div>
  )
}
