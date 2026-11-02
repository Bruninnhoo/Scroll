import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { errorMessage } from '../../api/client'
import { campaignsApi, librariesApi } from '../../api/endpoints'
import type { CampaignImport, Library } from '../../api/types'
import { useRpgSystems } from '../../hooks/useRpgSystems'
import { useToast } from '../../toast'
import { IconLibrary } from '../Icons'
import { CONTENT_GROUPS, ImportLibraryModal } from '../ImportLibraryModal'

type ImportedGroup = {
  libraryId: string
  libraryName: string | null
  libraryIconUrl: string | null
  items: CampaignImport[]
  isFull: boolean
}

function groupByLibrary(imports: CampaignImport[]): ImportedGroup[] {
  const groups = new Map<string, ImportedGroup>()
  for (const imp of imports) {
    if (!imp.libraryId) continue
    const g = groups.get(imp.libraryId) ?? {
      libraryId: imp.libraryId,
      libraryName: imp.libraryName,
      libraryIconUrl: imp.libraryIconUrl,
      items: [],
      isFull: false,
    }
    g.items.push(imp)
    groups.set(imp.libraryId, g)
  }
  return [...groups.values()].map((g) => {
    const total = g.items[0]?.libraryTotalCount ?? 0
    return { ...g, isFull: total > 0 && g.items.length >= total }
  })
}

function ImportedLibraryRow({ group, readOnly, removing, onRemove }: { group: ImportedGroup; readOnly: boolean; removing: boolean; onRemove: () => void }) {
  const counts = CONTENT_GROUPS.flatMap(({ type, icon }) => {
    const n = group.items.filter((i) => i.contentType === type).length
    return n ? [<span key={type} className="ifl-card-count">{icon}{n}</span>] : []
  })

  return (
    <div className="ifl-card ifl-imported-card">
      <div className="ifl-card-thumb">
        {group.libraryIconUrl ? <img src={group.libraryIconUrl} alt={group.libraryName ?? ''} /> : <span className="ifl-card-placeholder"><IconLibrary /></span>}
      </div>
      <div className="ifl-card-info">
        <div className="ifl-card-name">{group.libraryName}</div>
        <div className="ifl-card-meta">
          <span className={`ifl-mode-badge ${group.isFull ? 'ifl-mode-badge--full' : 'ifl-mode-badge--partial'}`}>
            {group.isFull ? 'Completo' : 'Parcial'}
          </span>
          {counts.length > 0 && <span className="ifl-card-counts">{counts}</span>}
        </div>
      </div>
      {!readOnly && (
        <button className="btn btn-ghost btn-sm ifl-remove-btn" title="Remover biblioteca" disabled={removing} onClick={onRemove}>
          ×
        </button>
      )}
    </div>
  )
}

function LibraryRow({ lib, systemName, onImport }: { lib: Library; systemName?: string; onImport: () => void }) {
  return (
    <div className="ifl-card">
      <div className="ifl-card-thumb">
        {lib.iconUrl ? <img src={lib.iconUrl} alt={lib.name} /> : <span className="ifl-card-placeholder"><IconLibrary /></span>}
      </div>
      <div className="ifl-card-info">
        <div className="ifl-card-name">{lib.name}</div>
        <div className="ifl-card-meta">{systemName && <span className="ifl-card-system">{systemName}</span>}</div>
        {lib.tags.length > 0 && (
          <div className="ifl-card-tags">
            {lib.tags.slice(0, 3).map((t) => (
              <span key={t} className="lib-tag">
                {t}
              </span>
            ))}
            {lib.tags.length > 3 && <span className="lib-tag lib-tag--more">+{lib.tags.length - 3}</span>}
          </div>
        )}
      </div>
      <button className="btn btn-secondary btn-sm" onClick={onImport}>
        Importar
      </button>
    </div>
  )
}

/** RF-M01/M03: bibliotecas já importadas + curtidas/busca para importar mais (só o Mestre chega aqui). */
export function ImportFromLibrary({ campaignId, imports, readOnly }: { campaignId: string; imports: CampaignImport[]; readOnly: boolean }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const systems = useRpgSystems()
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [target, setTarget] = useState<Library | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 400)
    return () => clearTimeout(t)
  }, [search])

  const isSearching = search.trim().length > 0
  const liked = useQuery({
    queryKey: ['libraries', { liked: 'true', perPage: 50 }],
    queryFn: () => librariesApi.list({ liked: 'true', perPage: 50 }),
    enabled: !readOnly,
  })
  const results = useQuery({
    queryKey: ['libraries', { q: debounced, perPage: 20 }],
    queryFn: () => librariesApi.list({ q: debounced, perPage: 20 }),
    enabled: !readOnly && !!debounced,
  })

  const removeLibrary = useMutation({
    mutationFn: (libraryId: string) => campaignsApi.removeLibraryImports(campaignId, libraryId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['campaign', campaignId] }),
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  const groups = groupByLibrary(imports)
  const source = isSearching ? results : liked
  const list = source.data?.data ?? []
  const searchPending = isSearching && (debounced !== search.trim() || results.isFetching)
  const systemName = (id: string | null) => systems.data?.find((s) => s.id === id)?.name

  return (
    <div className="ifl-section">
      <div className="ifl-block">
        <div className="ifl-block-header">
          <span className="ifl-block-title">Bibliotecas importadas</span>
          <span className="ifl-block-count">{groups.length}</span>
        </div>
        {groups.length === 0 ? (
          <p className="ifl-block-empty">Nenhuma biblioteca importada ainda.</p>
        ) : (
          <div className="ifl-list">
            {groups.map((g) => (
              <ImportedLibraryRow
                key={g.libraryId}
                group={g}
                readOnly={readOnly}
                removing={removeLibrary.isPending && removeLibrary.variables === g.libraryId}
                onRemove={() => removeLibrary.mutate(g.libraryId)}
              />
            ))}
          </div>
        )}
      </div>

      {!readOnly && (
        <div className="ifl-block">
          <div className="ifl-block-header">
            <span className="ifl-block-title">Bibliotecas disponíveis</span>
          </div>

          <div className="ifl-search-wrap">
            <input className="form-input ifl-search-input" placeholder="Buscar biblioteca..." value={search} onChange={(e) => setSearch(e.target.value)} />
            {searchPending && <span className="ifl-search-hint">Buscando...</span>}
          </div>

          {source.isLoading && !isSearching ? (
            <div className="chars-loading" style={{ padding: '1.5rem 0' }}>
              Carregando...
            </div>
          ) : source.isError ? (
            <p className="import-lib-empty">{errorMessage(source.error)}</p>
          ) : searchPending ? null : list.length === 0 ? (
            isSearching ? (
              <p className="import-lib-empty">Nenhuma biblioteca encontrada para "{search}".</p>
            ) : (
              <p className="import-lib-empty">
                Você ainda não curtiu nenhuma biblioteca. Explore a <Link to="/library">Biblioteca</Link> e curta conteúdos para ver aqui.
              </p>
            )
          ) : (
            <div className="ifl-list">
              {!isSearching && <p className="ifl-list-label">Curtidas</p>}
              {list.map((lib) => (
                <LibraryRow key={lib.id} lib={lib} systemName={systemName(lib.systemId)} onImport={() => setTarget(lib)} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* O modal já invalida ['campaign', id] ao importar. */}
      {target && <ImportLibraryModal library={target} onClose={() => setTarget(null)} preselectedCampaignId={campaignId} />}
    </div>
  )
}
