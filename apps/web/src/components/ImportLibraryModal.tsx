import type { ContentType } from '@scrollforge/shared'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { errorMessage } from '../api/client'
import { campaignsApi, librariesApi } from '../api/endpoints'
import type { Library, LibraryContent } from '../api/types'
import { useToast } from '../toast'
import { IconCheck, IconClaw, IconClose, IconDownload, IconLibrary, IconMap, IconSpell, IconSword } from './Icons'
import { Modal } from './Modal'

export const CONTENT_GROUPS: { key: 'creatures' | 'items' | 'spells' | 'maps'; type: ContentType; label: string; icon: ReactNode }[] = [
  { key: 'creatures', type: 'creature', label: 'Criaturas', icon: <IconClaw /> },
  { key: 'items', type: 'item', label: 'Itens', icon: <IconSword /> },
  { key: 'spells', type: 'spell', label: 'Feitiços', icon: <IconSpell /> },
  { key: 'maps', type: 'map', label: 'Mapas', icon: <IconMap /> },
]

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * RF-M01/M03: importa a biblioteca inteira ou uma seleção para uma campanha do Mestre.
 * No modo parcial, o que já estava importado vem marcado; desmarcar remove a importação.
 */
export function ImportLibraryModal({
  library,
  onClose,
  preselectedCampaignId,
}: {
  library: Pick<Library, 'id' | 'name' | 'thumbnailUrl'>
  onClose: () => void
  preselectedCampaignId?: string
}) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [step, setStep] = useState<1 | 2>(preselectedCampaignId ? 2 : 1)
  const [campaignId, setCampaignId] = useState(preselectedCampaignId ?? '')
  const [mode, setMode] = useState<'full' | 'partial' | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState<{ imported: number; removed: number; createdPrivate: boolean } | null>(null)

  const campaigns = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => campaignsApi.list(),
    enabled: !preselectedCampaignId,
    select: (all) => all.filter((c) => c.isOwner),
  })
  useEffect(() => {
    if (!campaignId && campaigns.data?.[0]) setCampaignId(campaigns.data[0].id)
  }, [campaigns.data, campaignId])

  const partial = mode === 'partial'
  const detail = useQuery({ queryKey: ['library', library.id], queryFn: () => librariesApi.get(library.id), enabled: partial })
  const imports = useQuery({
    queryKey: ['campaign', campaignId, 'imports'],
    queryFn: () => campaignsApi.imports(campaignId),
    enabled: partial && !!campaignId,
  })

  // contentId → importId do que já veio desta biblioteca.
  const existing = new Map(
    (imports.data ?? []).filter((i) => i.libraryId === library.id).map((i) => [i.contentId, i.id]),
  )
  useEffect(() => {
    if (imports.data) setSelected(new Set(imports.data.filter((i) => i.libraryId === library.id).map((i) => i.contentId)))
  }, [imports.data, library.id])

  const toggle = (ids: string[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev)
      for (const id of ids) on ? next.add(id) : next.delete(id)
      return next
    })

  const handleImport = async () => {
    if (!campaignId || !mode) return
    setImporting(true)
    try {
      if (mode === 'full') {
        const res = await campaignsApi.importLibrary(campaignId, { libraryId: library.id, mode: 'full' })
        setResult({ imported: res.importedCount, removed: 0, createdPrivate: !!res.privateLibraryId })
      } else {
        const contents = detail.data?.contents
        const itemIds = CONTENT_GROUPS.flatMap(({ key, type }) =>
          (contents?.[key] ?? []).filter((c) => selected.has(c.id)).map((c) => ({ type, id: c.id })),
        )
        const toRemove = [...existing].filter(([contentId]) => !selected.has(contentId)).map(([, importId]) => importId)
        if (!itemIds.length && !toRemove.length) return onClose()

        await Promise.all(toRemove.map((importId) => campaignsApi.removeImport(campaignId, importId)))
        const res = itemIds.length
          ? await campaignsApi.importLibrary(campaignId, { libraryId: library.id, mode: 'partial', itemIds })
          : null
        setResult({ imported: res?.importedCount ?? 0, removed: toRemove.length, createdPrivate: !!res?.privateLibraryId })
      }
      await queryClient.invalidateQueries({ queryKey: ['campaign', campaignId] })
    } catch (err) {
      toast.error('Erro', errorMessage(err))
    } finally {
      setImporting(false)
    }
  }

  if (result) {
    return (
      <Modal onClose={onClose} className="import-lib-modal">
        <div className="import-lib-panel">
          <div className="import-lib-success">
            <div className="import-lib-success-icon"><IconCheck /></div>
            <div className="import-lib-success-msg">
              {[
                result.imported > 0 && plural(result.imported, 'item importado', 'itens importados'),
                result.removed > 0 && plural(result.removed, 'item removido', 'itens removidos'),
              ]
                .filter(Boolean)
                .join(' · ') || 'Nada novo para importar — tudo já estava na campanha.'}
            </div>
            {result.createdPrivate && result.imported > 0 && (
              <p className="import-lib-success-hint">Os itens foram copiados para a biblioteca privada da campanha.</p>
            )}
            <button className="btn btn-primary" onClick={onClose}>
              Fechar
            </button>
          </div>
        </div>
      </Modal>
    )
  }

  const contents = detail.data?.contents
  const isEmpty = contents && CONTENT_GROUPS.every((g) => !contents[g.key].length)

  return (
    <Modal onClose={onClose} className="import-lib-modal">
      <div className="import-lib-panel">
        <div className="import-lib-header">
          <div className="import-lib-header-info">
            {library.thumbnailUrl ? (
              <img src={library.thumbnailUrl} alt={library.name} className="import-lib-header-thumb" />
            ) : (
              <div className="import-lib-header-thumb import-lib-header-thumb--placeholder"><IconLibrary /></div>
            )}
            <div>
              <div className="import-lib-header-label">Importar biblioteca</div>
              <div className="import-lib-header-name">{library.name}</div>
            </div>
          </div>
          <button className="dice-close-btn" onClick={onClose} aria-label="Fechar">
            <IconClose />
          </button>
        </div>

        {!preselectedCampaignId && (
          <div className="import-lib-steps">
            <span className="import-lib-step-dot active">1</span>
            <span className="import-lib-step-line" />
            <span className={`import-lib-step-dot ${step === 2 ? 'active' : ''}`}>2</span>
          </div>
        )}

        <div className="import-lib-body">
          {step === 1 && (
            <div className="import-lib-step">
              <div className="import-lib-step-title">Escolher campanha</div>
              {campaigns.isLoading ? (
                <div className="chars-loading" style={{ padding: '1rem 0' }}>
                  Carregando campanhas...
                </div>
              ) : !campaigns.data?.length ? (
                <p className="import-lib-empty">Você não possui campanhas como Mestre.</p>
              ) : (
                <select
                  className="form-input form-select"
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  aria-label="Campanha"
                >
                  {campaigns.data.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="import-lib-step">
              <div className="import-lib-step-title">Como deseja importar?</div>
              <div className="import-lib-mode-cards">
                <button
                  type="button"
                  className={`import-lib-mode-card ${mode === 'full' ? 'import-lib-mode-card--active' : ''}`}
                  onClick={() => setMode('full')}
                >
                  <span className="import-lib-mode-icon"><IconDownload /></span>
                  <span className="import-lib-mode-title">Importar tudo</span>
                  <span className="import-lib-mode-desc">Todas as criaturas, itens, feitiços e mapas</span>
                </button>
                <button
                  type="button"
                  className={`import-lib-mode-card ${partial ? 'import-lib-mode-card--active' : ''}`}
                  onClick={() => setMode('partial')}
                >
                  <span className="import-lib-mode-icon"><IconCheck /></span>
                  <span className="import-lib-mode-title">Selecionar itens</span>
                  <span className="import-lib-mode-desc">Escolha quais conteúdos importar</span>
                </button>
              </div>

              {partial &&
                (detail.isLoading || imports.isLoading ? (
                  <div className="chars-loading" style={{ padding: '1rem 0' }}>
                    Carregando conteúdo...
                  </div>
                ) : contents ? (
                  <>
                    <div className="import-lib-banner">
                      Os itens selecionados serão copiados para a biblioteca privada da campanha.
                    </div>
                    <div className="import-lib-groups">
                      {CONTENT_GROUPS.map((g) => (
                        <ItemsGroup
                          key={g.key}
                          label={g.label}
                          icon={g.icon}
                          items={contents[g.key]}
                          selected={selected}
                          onToggle={toggle}
                        />
                      ))}
                      {isEmpty && <p className="import-lib-empty">Esta biblioteca não possui conteúdo ainda.</p>}
                    </div>
                    <div className="import-lib-count-hint">
                      {plural(selected.size, 'item selecionado', 'itens selecionados')}
                    </div>
                  </>
                ) : null)}
            </div>
          )}
        </div>

        <div className="import-lib-footer">
          {step === 1 ? (
            <>
              <button className="btn btn-primary" disabled={!campaignId} onClick={() => setStep(2)}>
                Próximo
              </button>
              <button className="btn btn-ghost" onClick={onClose}>
                Cancelar
              </button>
            </>
          ) : (
            <>
              <button
                className="btn btn-primary"
                disabled={!mode || (partial && !selected.size && !existing.size) || importing}
                onClick={handleImport}
              >
                {importing ? 'Importando...' : 'Importar'}
              </button>
              {!preselectedCampaignId && (
                <button className="btn btn-ghost" onClick={() => setStep(1)}>
                  Voltar
                </button>
              )}
              <button className="btn btn-ghost" onClick={onClose}>
                Cancelar
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}

function ItemsGroup({
  label,
  icon,
  items,
  selected,
  onToggle,
}: {
  label: string
  icon: ReactNode
  items: LibraryContent[]
  selected: Set<string>
  onToggle: (ids: string[], on: boolean) => void
}) {
  if (!items.length) return null
  const allChecked = items.every((it) => selected.has(it.id))
  return (
    <div className="import-lib-items-group">
      <div className="import-lib-group-header">
        <span className="import-lib-group-label">
          <span className="import-lib-group-icon">{icon}</span>
          {label} ({items.length})
        </span>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onToggle(items.map((it) => it.id), !allChecked)}
        >
          {allChecked ? 'Desmarcar todos' : 'Selecionar todos'}
        </button>
      </div>
      <div className="import-lib-items-list">
        {items.map((item) => {
          const preview = item.thumbnailUrl ?? (item.contentType === 'map' ? item.imageUrl : null)
          return (
            <label key={item.id} className="import-lib-item-row">
              <input
                type="checkbox"
                checked={selected.has(item.id)}
                onChange={(e) => onToggle([item.id], e.target.checked)}
              />
              {preview ? (
                <img src={preview} alt="" className="import-lib-item-thumb" />
              ) : (
                <span className="import-lib-item-icon-placeholder"><IconLibrary /></span>
              )}
              <span className="import-lib-item-name">{item.name}</span>
            </label>
          )
        })}
      </div>
    </div>
  )
}
