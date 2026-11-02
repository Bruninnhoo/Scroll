import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { errorMessage } from '../../api/client'
import { charactersApi } from '../../api/endpoints'
import type { CampaignImport, InventoryEntry } from '../../api/types'
import { useToast } from '../../toast'
import { IconClose, IconSword } from '../Icons'
import { Modal } from '../Modal'

const muted = { fontFamily: 'var(--font-heading)', fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' } as const
const stepBtn = { padding: '0.15rem 0.45rem', minWidth: 0 }

function AddItemModal({ items, onClose, onAdd }: { items: CampaignImport[]; onClose: () => void; onAdd: (importId: string, quantity: number) => Promise<unknown> }) {
  const [selected, setSelected] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [saving, setSaving] = useState(false)

  const confirm = async () => {
    setSaving(true)
    try {
      await onAdd(selected, quantity)
      onClose()
    } catch {
      setSaving(false) // o toast de erro vem da mutation
    }
  }

  return (
    <Modal onClose={onClose} className="cc-modal-backdrop">
      <div className="cc-modal">
        <div className="cc-modal-header">
          <span className="cc-modal-title">Adicionar Item ao Inventário</span>
          <button className="dice-close-btn" onClick={onClose}>
            <IconClose />
          </button>
        </div>
        <div className="form-group">
          <label className="form-label">Item</label>
          <select className="form-input form-select" value={selected} onChange={(e) => setSelected(e.target.value)}>
            <option value="">Selecione um item...</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Quantidade</label>
          <input
            type="number"
            min={1}
            className="form-input"
            value={quantity}
            onChange={(e) => setQuantity(Math.max(1, Math.floor(Number(e.target.value)) || 1))}
          />
        </div>
        <div className="cc-modal-footer">
          <button className="btn btn-primary" onClick={confirm} disabled={!selected || saving}>
            {saving ? 'Adicionando...' : 'Adicionar'}
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </div>
    </Modal>
  )
}

type Patch = { equipped?: boolean; quantity?: number; notes?: string | null }

function InventoryItemRow({
  entry,
  readOnly,
  busy,
  onPatch,
  onRemove,
}: {
  entry: InventoryEntry
  readOnly: boolean
  busy: boolean
  onPatch: (data: Patch) => void
  onRemove: () => void
}) {
  const [editingNotes, setEditingNotes] = useState(false)
  const [noteDraft, setNoteDraft] = useState(entry.notes ?? '')
  const [qty, setQty] = useState(String(entry.quantity))
  const [confirmRemove, setConfirmRemove] = useState(false)
  useEffect(() => setQty(String(entry.quantity)), [entry.quantity])

  const commitQty = () => {
    const n = Math.floor(Number(qty))
    if (n >= 1 && n !== entry.quantity) onPatch({ quantity: n })
    else setQty(String(entry.quantity))
  }
  const saveNote = () => {
    setEditingNotes(false)
    if (noteDraft !== (entry.notes ?? '')) onPatch({ notes: noteDraft || null })
  }

  return (
    <div className="content-section-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '0.5rem', padding: '0.75rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <div className="content-section-thumb" style={{ flexShrink: 0 }}>
          {entry.thumbnailUrl ? <img src={entry.thumbnailUrl} alt={entry.name} /> : <IconSword />}
        </div>

        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          <span className="content-section-name">{entry.name}</span>
          {entry.equipped && (
            <span
              style={{
                fontSize: '0.7rem',
                padding: '0.1rem 0.45rem',
                borderRadius: '99px',
                background: 'var(--gold)', // doc 05: `--color-accent` nunca existiu
                color: '#000',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Equipado
            </span>
          )}
        </div>

        {readOnly ? (
          <span style={muted}>{entry.quantity}×</span>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0 }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={stepBtn}
                disabled={busy || entry.quantity <= 1}
                onClick={() => onPatch({ quantity: entry.quantity - 1 })}
              >
                −
              </button>
              <input
                type="number"
                min={1}
                className="form-input"
                style={{ width: '3.5rem', padding: '0.2rem 0.35rem', textAlign: 'center', fontSize: '0.85rem' }}
                value={qty}
                disabled={busy}
                onChange={(e) => setQty(e.target.value)}
                onBlur={commitQty}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
              <button type="button" className="btn btn-ghost btn-sm" style={stepBtn} disabled={busy} onClick={() => onPatch({ quantity: entry.quantity + 1 })}>
                +
              </button>
            </div>

            <button type="button" className="btn btn-secondary btn-sm" style={{ flexShrink: 0 }} disabled={busy} onClick={() => onPatch({ equipped: !entry.equipped })}>
              {entry.equipped ? 'Desequipar' : 'Equipar'}
            </button>

            <button
              type="button"
              className={`btn btn-sm ${confirmRemove ? 'btn-danger' : 'btn-ghost'} content-section-remove`}
              disabled={busy}
              onClick={() => (confirmRemove ? onRemove() : setConfirmRemove(true))}
              title={confirmRemove ? 'Clique para confirmar' : 'Remover'}
            >
              {confirmRemove ? 'Confirmar' : <IconClose size={14} />}
            </button>
            {confirmRemove && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmRemove(false)}>
                Cancelar
              </button>
            )}
          </>
        )}
      </div>

      {editingNotes ? (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
          <textarea
            className="form-input"
            rows={2}
            style={{ flex: 1, fontSize: '0.82rem' }}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="Anotações sobre o item..."
            autoFocus
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={saveNote} disabled={busy}>
              Salvar
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setEditingNotes(false)
                setNoteDraft(entry.notes ?? '')
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : readOnly ? (
        entry.notes && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', paddingLeft: '0.25rem' }}>{entry.notes}</div>
      ) : (
        <button
          type="button"
          style={{ all: 'unset', fontSize: '0.8rem', color: 'var(--text-muted)', cursor: 'pointer', paddingLeft: '0.25rem' }}
          onClick={() => setEditingNotes(true)}
          title="Clique para editar anotações"
        >
          {entry.notes || <span style={{ fontStyle: 'italic' }}>Adicionar anotação...</span>}
        </button>
      )}
    </div>
  )
}

/** RF-I01..I03. RN-08: jogador só adiciona itens `starter`; o Mestre, qualquer item importado. */
export function InventoryPanel({
  campaignId,
  characterId,
  imports,
  isGm,
  readOnly,
}: {
  campaignId: string
  characterId: string
  imports: CampaignImport[]
  isGm: boolean
  readOnly: boolean
}) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [showAdd, setShowAdd] = useState(false)
  const key = ['campaign', campaignId, 'character', characterId, 'inventory']
  const inventory = useQuery({ queryKey: key, queryFn: () => charactersApi.inventory(campaignId, characterId) })
  const items = imports.filter((i) => i.contentType === 'item' && (isGm || i.starter))
  const canAdd = !readOnly && items.length > 0

  const onError = (err: unknown) => toast.error('Erro', errorMessage(err))
  // POST devolve a lista inteira (soma à quantidade se o item já estava lá).
  const add = useMutation({
    mutationFn: ({ importId, quantity }: { importId: string; quantity: number }) =>
      charactersApi.addItem(campaignId, characterId, { importId, quantity }),
    onSuccess: (list) => queryClient.setQueryData(key, list),
    onError,
  })
  const patch = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Patch }) => charactersApi.updateItem(campaignId, characterId, id, data),
    onSuccess: (entry) => queryClient.setQueryData<InventoryEntry[]>(key, (prev) => prev?.map((e) => (e.id === entry.id ? entry : e))),
    onError,
  })
  const remove = useMutation({
    mutationFn: (id: string) => charactersApi.removeItem(campaignId, characterId, id),
    onSuccess: (_, id) => queryClient.setQueryData<InventoryEntry[]>(key, (prev) => prev?.filter((e) => e.id !== id)),
    onError,
  })
  const busy = (id: string) => (patch.isPending && patch.variables?.id === id) || (remove.isPending && remove.variables === id)

  if (inventory.isPending) {
    return (
      <div className="chars-loading" style={{ padding: '2rem 0' }}>
        Carregando inventário...
      </div>
    )
  }
  if (inventory.isError) return <div className="cc-empty">{errorMessage(inventory.error)}</div>

  const list = inventory.data
  const addButton = (style?: React.CSSProperties) => (
    <button className="btn btn-primary btn-sm" style={style} onClick={() => setShowAdd(true)}>
      + Adicionar Item
    </button>
  )

  return (
    <div className="content-section">
      <div className="content-section-bar">
        <span style={muted}>
          {list.length} {list.length === 1 ? 'item' : 'itens'}
        </span>
        {canAdd && addButton()}
      </div>

      {list.length === 0 ? (
        <div className="cc-empty">
          <p>Nenhum item no inventário.</p>
          {canAdd && addButton({ marginTop: '0.75rem' })}
          {!readOnly && items.length === 0 && (
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
              {isGm ? 'Nenhum item importado na campanha ainda.' : 'O Mestre ainda não definiu itens iniciais.'}
            </p>
          )}
        </div>
      ) : (
        <div className="content-section-list">
          {list.map((entry) => (
            <InventoryItemRow
              key={entry.id}
              entry={entry}
              readOnly={readOnly}
              busy={busy(entry.id)}
              onPatch={(data) => patch.mutate({ id: entry.id, data })}
              onRemove={() => remove.mutate(entry.id)}
            />
          ))}
        </div>
      )}

      {showAdd && <AddItemModal items={items} onClose={() => setShowAdd(false)} onAdd={(importId, quantity) => add.mutateAsync({ importId, quantity })} />}
    </div>
  )
}
