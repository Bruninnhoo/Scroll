import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { errorMessage } from '../../api/client'
import { campaignsApi, contentApi } from '../../api/endpoints'
import type { Campaign, LibraryContent, LibraryMap } from '../../api/types'
import { useToast } from '../../toast'
import { ConfirmModal } from '../ConfirmModal'
import { CONTENT_GROUPS } from '../ImportLibraryModal'
import { Modal } from '../Modal'
import { CreatureSheet } from './CreatureSheet'
import { ItemSheet } from './ItemSheet'
import { MapViewerModal } from './MapViewerModal'
import { SpellSheet } from './SpellSheet'

type Group = (typeof CONTENT_GROUPS)[number]

export const SINGULAR: Record<Group['key'], string> = {
  creatures: 'Criatura',
  items: 'Item',
  spells: 'Feitiço',
  maps: 'Mapa',
}

/** Campanhas em que o usuário é Mestre (mesma query/cache do ImportLibraryModal). */
export function useGmCampaigns() {
  return useQuery({
    queryKey: ['campaigns'],
    queryFn: () => campaignsApi.list(),
    select: (all) => all.filter((c) => c.isOwner),
  })
}

/**
 * Lista de uma aba do detalhe da biblioteca. O conteúdo já vem completo em `librariesApi.get`,
 * então a ficha abre sem nova requisição.
 */
export function ContentGrid({
  libraryId,
  group,
  items,
  isOwner,
}: {
  libraryId: string
  group: Group
  items: LibraryContent[]
  isOwner: boolean
}) {
  const toast = useToast()
  const queryClient = useQueryClient()
  // doc 05 §1.3: o legado testava `user.role`/`is_gm`, inexistentes — o botão nunca aparecia.
  // Mestre é papel por campanha (RN-01): basta ser dono de alguma.
  const gmCampaigns = useGmCampaigns().data ?? []
  const [open, setOpen] = useState<LibraryContent | null>(null)
  const [importing, setImporting] = useState<LibraryContent | null>(null)
  const [deleting, setDeleting] = useState<LibraryContent | null>(null)

  const remove = useMutation({
    mutationFn: (c: LibraryContent) => contentApi.remove(c.contentType, libraryId, c.id),
    onSuccess: () => {
      setDeleting(null)
      toast.success('Deletado!', `${SINGULAR[group.key]} removido da biblioteca.`)
      return queryClient.invalidateQueries({ queryKey: ['library', libraryId] })
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  if (!items.length) {
    return (
      <div className="chars-empty" style={{ padding: '2rem 0' }}>
        <div className="chars-empty-rune">{group.icon}</div>
        <p className="chars-empty-title">Nenhum(a) {SINGULAR[group.key]} nesta biblioteca</p>
        {isOwner && (
          <p className="chars-empty-desc">
            <Link to={`/library/${libraryId}/${group.key}/new`}>Adicionar {SINGULAR[group.key]}</Link>
          </p>
        )}
      </div>
    )
  }

  // RN-14: só conteúdo público pode ser importado individualmente.
  const actions = (item: LibraryContent) => (
    <>
      {gmCampaigns.length > 0 && item.visibility === 'public' && (
        <button className="btn btn-secondary btn-sm" onClick={() => setImporting(item)}>
          Importar
        </button>
      )}
      {isOwner && (
        <>
          <Link to={`/library/${libraryId}/${group.key}/${item.id}/edit`} className="btn btn-ghost btn-sm">
            Editar
          </Link>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setDeleting(item)}
            style={{ color: 'var(--crimson-bright)' }}
          >
            Deletar
          </button>
        </>
      )}
    </>
  )

  return (
    <>
      {group.key === 'maps' ? (
        <div className="lib-maps-grid">
          {(items as LibraryMap[]).map((map) => (
            <div key={map.id} className="lib-map-card" onClick={() => map.imageUrl && setOpen(map)}>
              <div className="lib-map-card-thumb">
                {map.imageUrl ? (
                  <img src={map.imageUrl} alt={map.name} className="lib-map-card-img" />
                ) : (
                  <span className="lib-map-card-placeholder">◈</span>
                )}
                <div className="lib-map-card-overlay">
                  <span className="lib-map-card-overlay-text">Ver mapa</span>
                </div>
              </div>
              <div className="lib-map-card-footer">
                <span className="lib-map-card-name">{map.name}</span>
                {map.tags.length > 0 && (
                  <div className="lib-card-tags">
                    {map.tags.slice(0, 2).map((t) => (
                      <span key={t} className="lib-tag">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
                {map.description && <p className="lib-map-card-desc">{map.description}</p>}
                <div className="lib-map-card-actions" onClick={(e) => e.stopPropagation()}>
                  {actions(map)}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="lib-content-list">
          {items.map((item) => (
            <div
              key={item.id}
              className="lib-content-row lib-content-row--clickable"
              role="button"
              tabIndex={0}
              onClick={() => setOpen(item)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget && setOpen(item)}
            >
              <div className="lib-content-row-thumb">
                {item.contentType === 'creature' ? (
                  <div
                    className="lib-creature-thumb-token"
                    style={{ borderColor: item.token.borderColor ?? 'var(--gold-dim)' }}
                  >
                    {item.token.thumbnailUrl ? (
                      <img src={item.token.thumbnailUrl} alt={item.name} />
                    ) : (
                      <span className="lib-content-row-icon">☠</span>
                    )}
                  </div>
                ) : item.thumbnailUrl ? (
                  <img src={item.thumbnailUrl} alt={item.name} className="lib-content-row-img" />
                ) : (
                  <span className="lib-content-row-icon">{group.icon}</span>
                )}
              </div>
              <div className="lib-content-row-info">
                <span className="lib-content-row-name">{item.name}</span>
                {item.tags.length > 0 && (
                  <div className="lib-card-tags" style={{ marginTop: '0.25rem' }}>
                    {item.tags.slice(0, 3).map((t) => (
                      <span key={t} className="lib-tag">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="lib-content-row-actions" onClick={(e) => e.stopPropagation()}>
                {actions(item)}
              </div>
            </div>
          ))}
        </div>
      )}

      {open?.contentType === 'creature' && <CreatureSheet creature={open} onClose={() => setOpen(null)} />}
      {open?.contentType === 'item' && <ItemSheet item={open} onClose={() => setOpen(null)} />}
      {open?.contentType === 'spell' && <SpellSheet spell={open} onClose={() => setOpen(null)} />}
      {open?.contentType === 'map' && <MapViewerModal map={open} onClose={() => setOpen(null)} />}

      {importing && <ImportContentModal item={importing} campaigns={gmCampaigns} onClose={() => setImporting(null)} />}

      {deleting && (
        <ConfirmModal
          title={`Deletar ${SINGULAR[group.key]}`}
          message={`Tem certeza de que deseja deletar "${deleting.name}"? Esta ação não pode ser desfeita.`}
          confirmLabel="Deletar"
          danger
          busy={remove.isPending}
          onConfirm={() => remove.mutate(deleting)}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  )
}

/** RF-M04 / C12: importa um item para uma campanha do Mestre, com nome e overrides opcionais. */
function ImportContentModal({
  item,
  campaigns,
  onClose,
}: {
  item: LibraryContent
  campaigns: Campaign[]
  onClose: () => void
}) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [campaignId, setCampaignId] = useState(campaigns[0]?.id ?? '')
  const [customName, setCustomName] = useState('')
  const [overridesText, setOverridesText] = useState('')

  // `overrides` é um objeto (z.record); qualquer outro JSON é recusado aqui, antes da API.
  let overrides: Record<string, unknown> | undefined
  let jsonError = ''
  if (overridesText.trim()) {
    try {
      const parsed: unknown = JSON.parse(overridesText)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) overrides = parsed as Record<string, unknown>
      else jsonError = 'Informe um objeto JSON.'
    } catch {
      jsonError = 'JSON inválido.'
    }
  }

  const importItem = useMutation({
    mutationFn: () =>
      campaignsApi.importContent(campaignId, {
        contentType: item.contentType,
        contentId: item.id,
        customName: customName.trim() || undefined,
        overrides,
      }),
    onSuccess: () => {
      toast.success('Importado!', `"${item.name}" foi importado para a campanha.`)
      onClose()
      return queryClient.invalidateQueries({ queryKey: ['campaign', campaignId] })
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  return (
    <Modal onClose={onClose} className="lib-modal-backdrop">
      <div className="lib-modal lib-modal--lg">
        <div className="lib-modal-header">
          <span className="lib-modal-title">Importar para Campanha</span>
          <button className="lib-modal-close" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>
        <div className="lib-modal-body">
          <p className="lib-modal-item-name">"{item.name}"</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="import-campaign">
                Campanha de destino
              </label>
              <select
                id="import-campaign"
                className="form-input form-select"
                value={campaignId}
                onChange={(e) => setCampaignId(e.target.value)}
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="import-name">
                Nome personalizado (opcional)
              </label>
              <input
                id="import-name"
                className="form-input"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={item.name}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="import-overrides">
                Overrides (JSON opcional)
              </label>
              <textarea
                id="import-overrides"
                className={`form-input lib-json-editor ${jsonError ? 'input-error' : ''}`}
                value={overridesText}
                onChange={(e) => setOverridesText(e.target.value)}
                placeholder={'{\n  "hp": 50\n}'}
                rows={4}
              />
              {jsonError && <span className="form-error">{jsonError}</span>}
            </div>
          </div>
        </div>
        <div className="lib-modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="btn btn-primary"
            onClick={() => importItem.mutate()}
            disabled={importItem.isPending || !campaignId || !!jsonError}
          >
            {importItem.isPending ? 'Importando...' : 'Confirmar Importação'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
