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

/** RF-P06: barra de PV com cor por faixa. */
export function HpBar({ current, max }: { current: number | null; max: number | null }) {
  if (max == null) return null
  const value = current ?? max
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  const color =
    pct > 50
      ? 'linear-gradient(90deg,#16a34a,#4ade80)'
      : pct > 25
        ? 'linear-gradient(90deg,#d97706,#fbbf24)'
        : 'linear-gradient(90deg,#b91c1c,#f87171)'
  return (
    <div className="cc-hp-bar-wrap">
      <div className="cc-hp-bar-header">
        <span className="cc-hp-label">
          {value} / {max} PV
        </span>
      </div>
      <div className="cc-hp-bar-track">
        <div className="cc-hp-bar-fill" style={{ width: `${pct}%`, background: color }} />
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
        <div className="char-detail-section-title">Fichas na Campanha ({characters.length})</div>
        {!isOwner && !hasMyChar && !readOnly && (
          <button className="btn btn-primary btn-sm" onClick={onAdd}>
            + Adicionar minha ficha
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
                        <button className="cc-icon-btn" title="Inventário" onClick={() => setInspect({ cc, panel: 'inventory' })}>
                          ⚔
                        </button>
                        <button className="cc-icon-btn" title="Diário" onClick={() => setInspect({ cc, panel: 'journal' })}>
                          ✎
                        </button>
                      </>
                    )}
                    {!readOnly && (
                      <>
                        <button className="cc-icon-btn" title="Editar ficha" onClick={() => setEditing(cc)}>
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                        </button>
                        <button className="cc-icon-btn danger" title="Remover ficha" onClick={() => setRemoving(cc)}>
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6M14 11v6" />
                            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                          </svg>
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
