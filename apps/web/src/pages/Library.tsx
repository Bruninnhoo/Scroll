import { LibrarySort } from '@scrollforge/shared'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { z } from 'zod'
import { errorMessage } from '../api/client'
import { librariesApi, marketplaceApi } from '../api/endpoints'
import type { Library as LibraryT, Paginated } from '../api/types'
import { useUser } from '../auth'
import { IconAlert, IconLibrary, IconPlus, IconSearch } from '../components/Icons'
import { LibraryCard } from '../components/library/LibraryCard'
import { useRpgSystems } from '../hooks/useRpgSystems'
import { useToast } from '../toast'

const PER_PAGE = 20

const SORT_OPTIONS: { value: z.infer<typeof LibrarySort>; label: string }[] = [
  { value: 'newest', label: 'Mais recentes' },
  { value: 'likes', label: 'Mais curtidas' },
  { value: 'reviews', label: 'Mais bem avaliadas' },
  { value: 'imports', label: 'Mais importadas' },
]

const TABS = [
  { key: 'discover', label: 'Descobrir' },
  { key: 'liked', label: 'Curtidas' },
  { key: 'mine', label: 'Minhas bibliotecas' },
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
  const filtered = !!(q || tags || systemId)

  return (
    <div className="lib-page">
      <div className="container">
        <div className="lib-header">
          <div>
            <h1 className="chars-title">Biblioteca</h1>
            <p className="lib-header-count">
              {data
                ? data.total === 0
                  ? 'Nenhuma biblioteca'
                  : `${data.total} ${data.total === 1 ? 'biblioteca' : 'bibliotecas'}`
                : 'Acervo público de criaturas, itens, magias e mapas'}
              {data && tab === 'discover' && !filtered && ' para descobrir'}
            </p>
          </div>
          <Link to="/library/new" className="btn btn-primary">
            <IconPlus /> Nova biblioteca
          </Link>
        </div>

        <div className="lib-toolbar">
          <div className="tabs" role="tablist" aria-label="Seção da biblioteca">
            {TABS.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                className="tab"
                onClick={() => update({ tab: t.key === 'discover' ? '' : t.key })}
              >
                {t.label}
              </button>
            ))}
          </div>
          <label className="lib-sort">
            Ordenar por
            <select
              className="form-input form-select"
              value={sort}
              onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <form className="lib-filters" onSubmit={(e) => e.preventDefault()} role="search">
          <div className="lib-search">
            <IconSearch />
            <input
              className="form-input"
              type="search"
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              placeholder="Buscar por nome ou descrição"
              aria-label="Buscar"
            />
          </div>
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
            placeholder="Tags: undead, boss"
            aria-label="Tags"
          />
        </form>

        {list.isLoading ? (
          <div className="lib-grid" aria-busy="true" aria-label="Carregando bibliotecas">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="lib-card-skeleton">
                <div className="skeleton-banner" />
                <div className="lib-card-skeleton-body">
                  <div className="skeleton-line skeleton-line-lg" />
                  <div className="skeleton-line" />
                  <div className="skeleton-line skeleton-line-sm" />
                  <div className="skeleton-badges">
                    <div className="skeleton-badge" />
                    <div className="skeleton-badge" />
                  </div>
                </div>
              </div>
            ))}
          </div>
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
            <p className="chars-empty-title">
              {tab === 'mine' ? 'Você ainda não criou bibliotecas' : tab === 'liked' ? 'Nenhuma biblioteca curtida' : 'Nenhuma biblioteca encontrada'}
            </p>
            <p className="chars-empty-desc">
              {tab === 'mine' ? (
                <>
                  Monte seu acervo de criaturas, itens, magias e mapas e importe para as campanhas. <Link to="/library/new">Criar a primeira</Link>.
                </>
              ) : tab === 'liked' ? (
                <>
                  Curta bibliotecas em <Link to="/library">Descobrir</Link> para encontrá-las aqui depois.
                </>
              ) : filtered ? (
                <>
                  Tente outros termos ou{' '}
                  <button type="button" className="link-btn" onClick={() => { setQInput(''); setTagsInput(''); update({ q: '', tags: '', systemId: '' }) }}>
                    limpe os filtros
                  </button>
                  .
                </>
              ) : (
                <>
                  Ainda não há bibliotecas públicas. <Link to="/library/new">Crie a primeira</Link>.
                </>
              )}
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
          <nav className="lib-pagination" aria-label="Paginação">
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
          </nav>
        )}
      </div>
    </div>
  )
}
