import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { librariesApi, marketplaceApi } from '../api/endpoints'
import type { LibraryDetail as LibraryDetailT } from '../api/types'
import { ConfirmModal } from '../components/ConfirmModal'
import { MoreMenu } from '../components/MoreMenu'
import { IconArrowRight, IconDownload, IconHeart, IconLibrary, IconPlus, IconStar, IconTrash } from '../components/Icons'
import { CONTENT_GROUPS, ImportLibraryModal } from '../components/ImportLibraryModal'
import { ContentGrid, SINGULAR } from '../components/library/ContentGrid'
import { LibraryCoverArt, VISIBILITY_LABEL } from '../components/library/LibraryCard'
import { ReviewsSection } from '../components/library/ReviewsSection'
import { useRpgSystems } from '../hooks/useRpgSystems'
import { useToast } from '../toast'

type TabKey = (typeof CONTENT_GROUPS)[number]['key']

export function LibraryDetail() {
  const { libraryId = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: systems } = useRpgSystems()
  const [picked, setTab] = useState<TabKey | null>(null)
  const [importing, setImporting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const queryKey = ['library', libraryId]
  const query = useQuery({ queryKey, queryFn: () => librariesApi.get(libraryId) })

  // Curtida otimista no cabeçalho; a listagem do marketplace é invalidada ao final.
  const like = useMutation({
    mutationFn: (liked: boolean) => (liked ? marketplaceApi.unlike(libraryId) : marketplaceApi.like(libraryId)),
    onMutate: async (liked) => {
      await queryClient.cancelQueries({ queryKey, exact: true })
      const previous = queryClient.getQueryData<LibraryDetailT>(queryKey)
      queryClient.setQueryData<LibraryDetailT>(
        queryKey,
        (old) => old && { ...old, liked: !liked, likesCount: old.likesCount + (liked ? -1 : 1) },
      )
      return { previous }
    },
    onError: (err, _liked, ctx) => {
      queryClient.setQueryData(queryKey, ctx?.previous)
      toast.error('Erro', errorMessage(err))
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey, exact: true }),
        queryClient.invalidateQueries({ queryKey: ['libraries'] }),
      ]),
  })

  const remove = useMutation({
    mutationFn: () => librariesApi.remove(libraryId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey })
      void queryClient.invalidateQueries({ queryKey: ['libraries'] })
      toast.success('Deletada!', 'Biblioteca removida com sucesso.')
      navigate('/library', { replace: true })
    },
    onError: (err) => toast.error('Erro', errorMessage(err)),
  })

  if (query.isLoading) {
    return (
      <div className="lib-page">
        <div className="container">
          <div className="chars-loading">Carregando biblioteca...</div>
        </div>
      </div>
    )
  }

  const library = query.data
  if (!library) {
    return (
      <div className="lib-page">
        <div className="container">
          <div className="chars-empty">
            <div className="chars-empty-rune">
              <IconLibrary />
            </div>
            <p className="chars-empty-title">Biblioteca não encontrada</p>
            <p className="chars-empty-desc">
              {errorMessage(query.error)} <Link to="/library">Voltar à Biblioteca</Link>
            </p>
          </div>
        </div>
      </div>
    )
  }

  const isOwner = library.isMine
  const systemName = library.systemId ? systems?.find((s) => s.id === library.systemId)?.name : null
  const visibility = VISIBILITY_LABEL[library.visibility]
  // Abre na primeira aba com conteúdo; quem não é dono não vê abas vazias.
  const filled = CONTENT_GROUPS.filter((g) => library.contents[g.key].length > 0)
  const tabs = isOwner || filled.length === 0 ? CONTENT_GROUPS : filled
  const tab: TabKey = picked ?? filled[0]?.key ?? 'creatures'
  const group = CONTENT_GROUPS.find((g) => g.key === tab)
  const totalItems = CONTENT_GROUPS.reduce((n, g) => n + library.contents[g.key].length, 0)
  const previews = [...library.contents.maps, ...library.contents.creatures, ...library.contents.items, ...library.contents.spells]
    .map((c) => c.thumbnailUrl ?? ('imageUrl' in c ? c.imageUrl : null))
    .filter((u): u is string => !!u)
    .slice(0, 4)
  // Com uma imagem só (capa própria ou único item), ela vai inteira sobre um fundo desfocado dela mesma.
  const blurSrc = library.thumbnailUrl ?? (previews.length === 1 ? previews[0] : null)

  return (
    <div className="lib-page">
      <div className="container">
        <div className="lib-detail-bar">
          <Link to="/library" className="btn btn-ghost btn-sm">
            <span className="icon-flip">
              <IconArrowRight />
            </span>
            Biblioteca
          </Link>
          <div className="lib-detail-actions">
            {isOwner && (
              <>
                <Link to={`/library/${library.id}/edit`} className="btn btn-secondary">
                  Editar
                </Link>
                <MoreMenu label="Mais ações da biblioteca">
                  <button type="button" className="more-menu-item danger" onClick={() => setConfirmDelete(true)}>
                    <IconTrash /> Excluir biblioteca
                  </button>
                </MoreMenu>
              </>
            )}
          </div>
        </div>

        <section className="lib-hero" aria-labelledby="lib-title">
          <div className="lib-hero-banner">
            {/* Imagem própria: fundo desfocado + imagem inteira por cima, sem esticar uploads pequenos */}
            {blurSrc && <img className="lib-hero-blur" src={blurSrc} alt="" aria-hidden />}
            <LibraryCoverArt
              imgClassName="lib-hero-img"
              library={{
                thumbnailUrl: library.thumbnailUrl,
                counts: { creatures: library.contents.creatures.length, items: library.contents.items.length, spells: library.contents.spells.length, maps: library.contents.maps.length },
                previews,
              }}
            />
          </div>
          <div className="lib-hero-body">
            <div className="lib-hero-head">
              <div className="lib-hero-icon">
                {library.iconUrl ? <img src={library.iconUrl} alt="" /> : <IconLibrary />}
              </div>
              <div className="lib-hero-title">
                <h1 id="lib-title">{library.name}</h1>
                <div className="lib-hero-chips">
                  {visibility && <span className="lib-tag">{visibility}</span>}
                  {systemName && <span className="lib-tag lib-tag--system">{systemName}</span>}
                  {library.tags.map((tag) => (
                    <span key={tag} className="lib-tag">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
              <button type="button" className="btn btn-primary lib-hero-import" onClick={() => setImporting(true)}>
                <IconDownload /> Importar para campanha
              </button>
            </div>

            <div className="lib-hero-meta">
              {library.creatorUsername && (
                <span className="lib-hero-meta-item">
                  por <span className="lib-hero-author">{library.creatorUsername}</span>
                </span>
              )}
              <button
                type="button"
                className="lib-like lib-like--count"
                onClick={() => like.mutate(library.liked)}
                disabled={like.isPending}
                aria-pressed={library.liked}
                aria-label={library.liked ? 'Descurtir' : 'Curtir'}
              >
                <IconHeart /> {library.likesCount}
              </button>
              <span className="lib-hero-meta-item" title={library.reviewsCount ? `${library.reviewsCount} avaliações` : 'Sem avaliações'}>
                <IconStar />
                {library.reviewsCount ? (
                  <>
                    <strong>{library.reviewsAvg.toFixed(1)}</strong> ({library.reviewsCount})
                  </>
                ) : (
                  'Sem avaliações'
                )}
              </span>
              <span className="lib-hero-meta-item">
                <IconDownload />
                <strong>{library.importsCount}</strong> {library.importsCount === 1 ? 'importação' : 'importações'}
              </span>
              <span className="lib-hero-meta-item">
                <IconLibrary />
                <strong>{totalItems}</strong> {totalItems === 1 ? 'item no acervo' : 'itens no acervo'}
              </span>
            </div>

            {library.description && <p className="lib-hero-desc">{library.description}</p>}
          </div>
        </section>

        <div className="lib-content-head">
          {tabs.length === 1 ? (
            <h2 className="lib-content-title">
              {tabs[0]!.icon} {tabs[0]!.label}
            </h2>
          ) : (
            <div className="tabs" role="tablist" aria-label="Tipo de conteúdo">
              {tabs.map((g) => (
                <button
                  key={g.key}
                  role="tab"
                  aria-selected={tab === g.key}
                  data-tab={g.key}
                  className="tab"
                  onClick={() => setTab(g.key)}
                >
                  {g.icon}
                  {g.label}
                  <span className="lib-tab-count">{library.contents[g.key].length}</span>
                </button>
              ))}
            </div>
          )}
          {isOwner && (
            <Link to={`/library/${library.id}/${tab}/new`} className="btn btn-secondary btn-sm">
              <IconPlus /> {SINGULAR[tab]}
            </Link>
          )}
        </div>

        {group && (
          <ContentGrid key={tab} libraryId={library.id} group={group} items={library.contents[tab]} isOwner={isOwner} />
        )}

        <ReviewsSection libraryId={library.id} avg={library.reviewsAvg} count={library.reviewsCount} />
      </div>

      {importing && <ImportLibraryModal library={library} onClose={() => setImporting(false)} />}

      {confirmDelete && (
        <ConfirmModal
          title="Excluir biblioteca?"
          message="Todo o conteúdo desta biblioteca — criaturas, itens, magias e mapas — será removido permanentemente. Esta ação não pode ser desfeita."
          confirmLabel={remove.isPending ? 'Deletando...' : 'Confirmar exclusão'}
          danger
          busy={remove.isPending}
          onConfirm={() => remove.mutate()}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </div>
  )
}
