import { LibrarySort } from '@scrollforge/shared'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { z } from 'zod'
import { errorMessage } from '../api/client'
import { librariesApi, marketplaceApi } from '../api/endpoints'
import type { Library as LibraryT, Paginated } from '../api/types'
import { useUser } from '../auth'
import { IconAlert, IconLibrary, IconPlus } from '../components/Icons'
import { LibraryCard } from '../components/library/LibraryCard'
import { useRpgSystems } from '../hooks/useRpgSystems'
import { useToast } from '../toast'

const PER_PAGE = 20

const SORT_OPTIONS: { value: z.infer<typeof LibrarySort>; label: string }[] = [
  { value: 'newest', label: 'Mais recentes' },
  { value: 'likes', label: 'Mais curtidos' },
  { value: 'reviews', label: 'Mais bem avaliados' },
  { value: 'imports', label: 'Mais importados' },
]

const TABS = [
  { key: 'discover', label: 'Descobrir' },
  { key: 'liked', label: 'Curtidas' },
  { key: 'mine', label: 'Minhas Bibliotecas' },
] as const
type Tab = (typeof TABS)[number]['key']

/** RF-B05/B06: marketplace. Filtros vivem na URL (compartilháveis, sobrevivem ao voltar). */
export function Library() {
  const user = useUser()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: systems } = useRpgSystems()
  const [params, setParams] = useSearchParams()

  const q = params.get('q') ?? ''
  const tags = params.get('tags') ?? ''
  const systemId = params.get('systemId') ?? ''
  const sort = LibrarySort.catch('newest').parse(params.get('sort'))
  const tab: Tab = TABS.find((t) => t.key === params.get('tab'))?.key ?? 'discover'
  const page = Math.max(1, Number(params.get('page')) || 1)

  const [qInput, setQInput] = useState(q)
  const [tagsInput, setTagsInput] = useState(tags)

  /** Aplica mudanças na URL; qualquer filtro novo volta para a página 1. */
  const update = useCallback(
    (patch: Record<string, string>) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k)
          if (!('page' in patch)) next.delete('page')
          return next
        },
        { replace: true },
      ),
    [setParams],
  )

  // Debounce de 400 ms: a URL (e a busca) só muda quando o usuário para de digitar.
  useEffect(() => {
    if (qInput.trim() === q && tagsInput.trim() === tags) return
    const t = setTimeout(() => update({ q: qInput.trim(), tags: tagsInput.trim() }), 400)
    return () => clearTimeout(t)
  }, [qInput, tagsInput, q, tags, update])

  const query = {
    page,
    perPage: PER_PAGE,
    sort,
    q: q || undefined,
    systemId: systemId || undefined,
    tags: tags || undefined,
    creatorId: tab === 'mine' ? user.id : undefined,
    liked: tab === 'liked' ? ('true' as const) : undefined,
  }
  const queryKey = ['libraries', query]
  const list = useQuery({ queryKey, queryFn: () => librariesApi.list(query), placeholderData: keepPreviousData })

  // Curtida otimista: o card muda na hora e volta se a API recusar.
  const like = useMutation({
    mutationFn: (lib: LibraryT) => (lib.liked ? marketplaceApi.unlike(lib.id) : marketplaceApi.like(lib.id)),
    onMutate: async (lib) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<Paginated<LibraryT>>(queryKey)
      queryClient.setQueryData<Paginated<LibraryT>>(queryKey, (old) =>
        old && {
          ...old,
          data: old.data.map((l) =>
            l.id === lib.id ? { ...l, liked: !l.liked, likesCount: l.likesCount + (l.liked ? -1 : 1) } : l,
          ),
        },
      )
      return { previous }
    },
    onError: (err, _lib, ctx) => {
      queryClient.setQueryData(queryKey, ctx?.previous)
      toast.error('Erro', errorMessage(err))
    },
    onSettled: (_d, _e, lib) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['libraries'] }),
        queryClient.invalidateQueries({ queryKey: ['library', lib.id] }),
      ]),
  })

  const data = list.data
  const totalPages = data ? Math.ceil(data.total / PER_PAGE) : 0
  const goDiscover = (patch: Record<string, string>) => update({ ...patch, tab: '' })

  return (
    <div className="lib-page">
      <div className="container">
        <div className="lib-header">
          <div>
            <h1 className="chars-title">Biblioteca</h1>
            {!!data?.total && (
              <p className="lib-header-count">
                {data.total} {data.total === 1 ? 'biblioteca encontrada' : 'bibliotecas encontradas'}
              </p>
            )}
          </div>
          <Link to="/library/new" className="btn btn-primary">
            <IconPlus /> Nova Biblioteca
          </Link>
        </div>

        <div className="lib-tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              className={`lib-tab-btn ${tab === t.key ? 'active' : ''}`}
              onClick={() => update({ tab: t.key === 'discover' ? '' : t.key })}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form className="lib-filters" onSubmit={(e) => e.preventDefault()}>
          <input
            className="form-input lib-search-input"
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            placeholder="Buscar por nome ou descrição..."
            aria-label="Buscar"
          />
          <select
            className="form-input form-select"
            value={systemId}
            onChange={(e) => update({ systemId: e.target.value })}
            aria-label="Sistema"
          >
            <option value="">Todos os sistemas</option>
            <option value="generic">Genérico</option>
            {systems?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            className="form-input"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="Tags (ex: undead, boss)"
            aria-label="Tags"
          />
          <select
            className="form-input form-select"
            value={sort}
            onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })}
            aria-label="Ordenação"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </form>

        {list.isLoading ? (
          <div className="chars-loading">Invocando bibliotecas...</div>
        ) : list.isError ? (
          <div className="chars-empty">
            <div className="chars-empty-rune">
              <IconAlert />
            </div>
            <p className="chars-empty-title">Não foi possível carregar as bibliotecas</p>
            <p className="chars-empty-desc">{errorMessage(list.error)}</p>
          </div>
        ) : !data?.data.length ? (
          <div className="chars-empty">
            <div className="chars-empty-rune">
              <IconLibrary />
            </div>
            <p className="chars-empty-title">Nenhuma biblioteca encontrada</p>
            <p className="chars-empty-desc">
              Tente outros filtros ou <Link to="/library/new">crie a primeira</Link>.
            </p>
          </div>
        ) : (
          <div className="lib-grid">
            {data.data.map((lib) => (
              <LibraryCard
                key={lib.id}
                library={lib}
                onLike={like.mutate}
                likeBusy={like.isPending && like.variables?.id === lib.id}
                onSystemClick={(id) => goDiscover({ systemId: id })}
                onTagClick={(tag) => {
                  setTagsInput(tag)
                  goDiscover({ tags: tag })
                }}
              />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="lib-pagination">
            <button
              className="btn btn-ghost btn-sm"
              disabled={page <= 1}
              onClick={() => update({ page: String(page - 1) })}
            >
              Anterior
            </button>
            <span className="lib-pagination-info">
              Página {page} de {totalPages}
            </span>
            <button
              className="btn btn-ghost btn-sm"
              disabled={page >= totalPages}
              onClick={() => update({ page: String(page + 1) })}
            >
              Próxima
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
