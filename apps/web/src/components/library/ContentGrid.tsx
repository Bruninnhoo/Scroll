import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { errorMessage } from '../../api/client'
import { campaignsApi, contentApi } from '../../api/endpoints'
import type { Campaign, LibraryContent, LibraryMap } from '../../api/types'
import { useToast } from '../../toast'
import { ConfirmModal } from '../ConfirmModal'
import { IconClose, IconEye, IconMap } from '../Icons'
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
  spells: 'Magia',
  maps: 'Mapa',
}

const ARTICLE: Record<Group['key'], string> = { creatures: 'a', items: 'o', spells: 'a', maps: 'o' }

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
  const noun = SINGULAR[group.key]
  const a = ARTICLE[group.key]

  const remove = useMutation({
    mutationFn: (c: LibraryContent) => contentApi.remove(c.contentType, libraryId, c.id),
    onSuccess: () => {
      setDeleting(null)
      toast.success(`Deletad${a}!`, `${noun} removid${a} da biblioteca.`)
      return queryClient.invalidateQueries({ queryKey: ['library', libraryId] })
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  if (!items.length) {
    return (
      <div className="lib-empty">
        <div className="lib-empty-icon">{group.icon}</div>
        <p className="lib-empty-title">Nenhum{a === 'a' ? 'a' : ''} {noun.toLowerCase()} nesta biblioteca</p>
        <p className="lib-empty-desc">
          {isOwner ? (
            <>
              <Link to={`/library/${libraryId}/${group.key}/new`}>Adicionar {noun.toLowerCase()}</Link> para começar o acervo.
            </>
          ) : (
            `O criador ainda não publicou ${group.label.toLowerCase()} aqui.`
          )}
        </p>
      </div>
    )
  }

  // RN-14: só conteúdo público pode ser importado individualmente.
  const actions = (item: LibraryContent) => (
    <>
      {gmCampaigns.length > 0 && item.visibility === 'public' && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setImporting(item)}>
          Importar
        </button>
      )}
      {isOwner && (
        <>
          <Link to={`/library/${libraryId}/${group.key}/${item.id}/edit`} className="btn btn-ghost btn-sm">
            Editar
          </Link>
          <button type="button" className="btn btn-danger btn-sm" onClick={() => setDeleting(item)}>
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
            <article
              key={map.id}
              className="lib-map-card"
              role="button"
              tabIndex={0}
              onClick={() => map.imageUrl && setOpen(map)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget && map.imageUrl && setOpen(map)}
            >
              <div className="lib-map-card-thumb">
                {map.imageUrl ? <img src={map.imageUrl} alt={map.name} /> : <IconMap />}
                {map.imageUrl && (
                  <div className="lib-map-card-overlay">
                    <IconEye /> Ver mapa
                  </div>
                )}
              </div>
              <div className="lib-map-card-body">
                <span className="lib-map-card-name">{map.name}</span>
                {map.tags.length > 0 && (
                  <div className="lib-card-tags">
                    {map.tags.slice(0, 3).map((t) => (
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
            </article>
          ))}
        </div>
      ) : (
        <div className="lib-rows">
          {items.map((item) => (
            <div
              key={item.id}
              className="lib-row"
              role="button"
              tabIndex={0}
              onClick={() => setOpen(item)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget && setOpen(item)}
            >
              {item.contentType === 'creature' ? (
                <div className="lib-row-portrait" style={item.token.borderColor ? { borderColor: item.token.borderColor } : undefined}>
                  {item.token.thumbnailUrl ? <img src={item.token.thumbnailUrl} alt="" /> : group.icon}
                </div>
              ) : (
                <div className={`lib-row-portrait${item.thumbnailUrl ? ' lib-row-portrait--square' : ''}`}>
                  {item.thumbnailUrl ? <img src={item.thumbnailUrl} alt="" /> : group.icon}
                </div>
              )}
              <div className="lib-row-info">
                <span className="lib-row-name">{item.name}</span>
                {item.tags.length > 0 && (
                  <div className="lib-card-tags">
                    {item.tags.slice(0, 4).map((t) => (
                      <span key={t} className="lib-tag">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="lib-row-actions" onClick={(e) => e.stopPropagation()}>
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
          title={`Deletar ${noun.toLowerCase()}?`}
          message={`"${deleting.name}" será removid${a} da biblioteca. Esta ação não pode ser desfeita.`}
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
    <Modal onClose={onClose} className="lib-modal-backdrop" labelledBy="import-content-title">
      <div className="lib-modal lib-modal--lg">
        <div className="lib-modal-header">
          <span className="lib-modal-title" id="import-content-title">
            Importar para campanha
          </span>
          <button type="button" className="lib-modal-close" onClick={onClose} aria-label="Fechar">
            <IconClose />
          </button>
        </div>
        <div className="lib-modal-body">
          <p className="lib-modal-item-name">{item.name}</p>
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
              Nome na campanha <span className="form-label-optional">opcional</span>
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
              Ajustes em JSON <span className="form-label-optional">opcional</span>
            </label>
            <textarea
              id="import-overrides"
              className={`form-input lib-json-editor ${jsonError ? 'input-error' : ''}`}
              value={overridesText}
              onChange={(e) => setOverridesText(e.target.value)}
              placeholder={'{\n  "hp": 50\n}'}
              rows={4}
            />
            {jsonError ? (
              <span className="form-error">{jsonError}</span>
            ) : (
              <span className="form-hint">Sobrescreve campos de stats só nesta campanha.</span>
            )}
          </div>
        </div>
        <div className="lib-modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => importItem.mutate()}
            disabled={importItem.isPending || !campaignId || !!jsonError}
          >
            {importItem.isPending ? 'Importando...' : 'Importar'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
