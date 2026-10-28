import type { ContentType } from '@scrollforge/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { errorMessage } from '../../api/client'
import { campaignsApi } from '../../api/endpoints'
import type { CampaignImport } from '../../api/types'
import { useToast } from '../../toast'
import { CONTENT_GROUPS } from '../ImportLibraryModal'
import { ImportFromLibrary } from './ImportFromLibrary'

const muted = { fontFamily: 'var(--font-heading)', fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' } as const

/** RF-M06: o Mestre marca itens como iniciais (entram no inventário de quem chega). */
function StarterToggle({ entry, campaignId }: { entry: CampaignImport; campaignId: string }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [qty, setQty] = useState(String(entry.starterQuantity ?? 1))

  const update = useMutation({
    mutationFn: (body: { starter: boolean; starterQuantity: number | null }) => campaignsApi.updateImport(campaignId, entry.id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['campaign', campaignId, 'imports'] }),
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  // Quantidade enviada ao sair do campo (o legado mandava um PATCH por tecla).
  const commitQty = () => {
    const n = Math.floor(Number(qty))
    if (n >= 1 && n !== entry.starterQuantity) update.mutate({ starter: true, starterQuantity: n })
    else setQty(String(entry.starterQuantity ?? 1))
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
      <label className="arsenal-starter-wrap" title="Item inicial do personagem">
        <input
          type="checkbox"
          className="arsenal-starter-cb"
          checked={entry.starter}
          disabled={update.isPending}
          onChange={(e) =>
            update.mutate(
              e.target.checked
                ? { starter: true, starterQuantity: entry.starterQuantity ?? 1 }
                : { starter: false, starterQuantity: null },
            )
          }
        />
        <span className={`arsenal-starter-text${entry.starter ? ' arsenal-starter-text--on' : ''}`}>Inicial</span>
      </label>
      {entry.starter && (
        <input
          type="number"
          min={1}
          className="arsenal-qty-input"
          value={qty}
          disabled={update.isPending}
          onChange={(e) => setQty(e.target.value)}
          onBlur={commitQty}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          title="Quantidade inicial"
        />
      )}
    </div>
  )
}

/** Bestiário/Arsenal/Grimório/Cartografia: as importações de um tipo (C4: `contentType` singular). */
export function TypedImportsTab({
  campaignId,
  imports,
  contentType,
  label,
  readOnly,
}: {
  campaignId: string
  imports: CampaignImport[]
  contentType: ContentType
  label: string
  readOnly: boolean
}) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [showImport, setShowImport] = useState(false)
  const icon = CONTENT_GROUPS.find((g) => g.type === contentType)?.icon ?? null
  const entries = imports.filter((i) => i.contentType === contentType)

  const remove = useMutation({
    mutationFn: (importId: string) => campaignsApi.removeImport(campaignId, importId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['campaign', campaignId] }),
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  return (
    <div className="content-section">
      <div className="content-section-bar">
        <span style={muted}>
          {entries.length} {label.toLowerCase()}
        </span>
        {!readOnly && (
          <button className="btn btn-primary btn-sm" onClick={() => setShowImport((s) => !s)}>
            + Importar
          </button>
        )}
      </div>

      {showImport && <ImportFromLibrary campaignId={campaignId} imports={imports} readOnly={readOnly} />}

      {entries.length === 0 ? (
        <div className="cc-empty">
          <p>Nenhum item em {label} ainda.</p>
          {!readOnly && !showImport && (
            <button className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }} onClick={() => setShowImport(true)}>
              + Importar da Biblioteca
            </button>
          )}
        </div>
      ) : (
        <div className="content-section-list">
          {entries.map((entry) => (
            <div key={entry.id} className="content-section-item">
              <div className="content-section-thumb">
                {entry.thumbnailUrl ? <img src={entry.thumbnailUrl} alt={entry.name} /> : <span>{icon}</span>}
              </div>
              <div className="content-section-info">
                <span className="content-section-name">{entry.name}</span>
                {entry.libraryName && <span className="content-section-meta">{entry.libraryName}</span>}
                {entry.starter && (
                  <span className="content-section-meta" style={{ color: 'var(--gold)' }}>
                    Inicial · {entry.starterQuantity ?? 1}×
                  </span>
                )}
              </div>
              {!readOnly && contentType === 'item' && <StarterToggle key={entry.starterQuantity} entry={entry} campaignId={campaignId} />}
              {!readOnly && (
                <button
                  className="btn btn-ghost btn-sm content-section-remove"
                  title="Remover"
                  disabled={remove.isPending && remove.variables === entry.id}
                  onClick={() => remove.mutate(entry.id)}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
