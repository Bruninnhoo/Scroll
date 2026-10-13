import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { librariesApi, marketplaceApi } from '../api/endpoints'
import type { LibraryDetail as LibraryDetailT } from '../api/types'
import { ConfirmModal } from '../components/ConfirmModal'
import { IconLibrary } from '../components/Icons'
import { CONTENT_GROUPS, ImportLibraryModal } from '../components/ImportLibraryModal'
import { ContentGrid, SINGULAR } from '../components/library/ContentGrid'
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
  const [tab, setTab] = useState<TabKey>('creatures')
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
          <div className="chars-loading" style={{ marginTop: '6rem' }}>
            Carregando biblioteca...
          </div>
        </div>
      </div>
    )
  }

  const library = query.data
  if (!library) {
    return (
      <div className="lib-page">
        <div className="container">
          <div className="chars-empty" style={{ marginTop: '6rem' }}>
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
  const group = CONTENT_GROUPS.find((g) => g.key === tab)

  return (
    <div className="lib-page">
      <div className="container">
        <div className="lib-breadcrumb">
          <Link to="/library">Biblioteca</Link>
          <span>›</span>
          <span>{library.name}</span>
        </div>

        <div className="lib-detail-banner">
          {library.thumbnailUrl ? (
            <img src={library.thumbnailUrl} alt={library.name} className="lib-detail-banner-img" />
          ) : (
            <div className="lib-detail-banner-placeholder">
              <IconLibrary />
            </div>
          )}
          <div className="lib-detail-banner-overlay" />
        </div>

        <div className="lib-detail-header">
          <div className="lib-detail-icon">
            {library.iconUrl ? (
              <img src={library.iconUrl} alt={library.name} className="lib-detail-icon-img" />
            ) : (
              <div className="lib-detail-icon-placeholder">
                <IconLibrary />
              </div>
            )}
          </div>

          <div className="lib-detail-meta">
            <h1 className="lib-detail-title">{library.name}</h1>

            {(systemName || library.tags.length > 0) && (
              <div className="lib-card-tags" style={{ marginTop: '1.25rem' }}>
                {systemName && <span className="lib-tag lib-tag--system">{systemName}</span>}
                {library.tags.map((tag) => (
                  <span key={tag} className="lib-tag">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            <div className="lib-detail-social">
              <button
                className={`lib-like-btn ${library.liked ? 'active' : ''}`}
                onClick={() => like.mutate(library.liked)}
                disabled={like.isPending}
                aria-pressed={library.liked}
              >
                {library.liked ? '♥' : '♡'} {library.likesCount}
              </button>
              {library.reviewsCount > 0 && (
                <span className="lib-detail-rating">
                  ★ {library.reviewsAvg.toFixed(1)}
                  <span className="lib-card-stat-sub">({library.reviewsCount})</span>
                </span>
              )}
              {library.importsCount > 0 && (
                <span className="lib-detail-rating">
                  ⬇ {library.importsCount} {library.importsCount === 1 ? 'importação' : 'importações'}
                </span>
              )}
            </div>

            <div className="lib-detail-actions">
              <button className="btn btn-primary" onClick={() => setImporting(true)}>
                ⬇ Importar Biblioteca
              </button>
              {isOwner && (
                <>
                  <Link to={`/library/${library.id}/edit`} className="btn btn-secondary">
                    Editar Biblioteca
                  </Link>
                  <button
                    className="btn btn-ghost"
                    onClick={() => setConfirmDelete(true)}
                    style={{ color: 'var(--crimson-bright)' }}
                  >
                    Deletar
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {library.description && (
          <div className="lib-content-section">
            <p className="lib-description">{library.description}</p>
          </div>
        )}

        <div className="lib-tabs" role="tablist">
          {CONTENT_GROUPS.map((g) => (
            <button
              key={g.key}
              role="tab"
              aria-selected={tab === g.key}
              data-tab={g.key}
              className={`lib-tab-btn ${tab === g.key ? 'active' : ''}`}
              onClick={() => setTab(g.key)}
            >
              <span className="lib-tab-icon">{g.icon}</span>
              <span className="lib-tab-label">{g.label}</span>
              <span className="lib-tab-count">{library.contents[g.key].length}</span>
            </button>
          ))}
        </div>

        {isOwner && (
          <div className="lib-tab-actions">
            <Link to={`/library/${library.id}/${tab}/new`} className="btn btn-primary btn-sm">
              + Adicionar {SINGULAR[tab]}
            </Link>
          </div>
        )}

        {group && (
          <ContentGrid key={tab} libraryId={library.id} group={group} items={library.contents[tab]} isOwner={isOwner} />
        )}

        <div className="rune-divider" />
        <ReviewsSection libraryId={library.id} />
      </div>

      {importing && <ImportLibraryModal library={library} onClose={() => setImporting(false)} />}

      {confirmDelete && (
        <ConfirmModal
          title="Deletar biblioteca?"
          message="Todo o conteúdo desta biblioteca — criaturas, itens, feitiços e mapas — será removido permanentemente. Esta ação não pode ser desfeita."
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
