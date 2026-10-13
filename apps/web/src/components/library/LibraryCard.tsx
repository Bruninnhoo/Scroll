import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Library } from '../../api/types'
import { useRpgSystems } from '../../hooks/useRpgSystems'
import { IconBag, IconBolt, IconDownload, IconHeart, IconLibrary, IconMap, IconStar, IconUsers } from '../Icons'
import { ImageLoader } from '../ImageLoader'
import { ImportLibraryModal } from '../ImportLibraryModal'

/**
 * Card do marketplace. `onSystemClick`/`onTagClick` viram filtros na listagem;
 * `preselectedCampaignId` pula a escolha de campanha (uso dentro de uma campanha).
 */
export function LibraryCard({
  library,
  onLike,
  likeBusy = false,
  preselectedCampaignId,
  onSystemClick,
  onTagClick,
}: {
  library: Library
  onLike?: (library: Library) => void
  likeBusy?: boolean
  preselectedCampaignId?: string
  onSystemClick?: (systemId: string) => void
  onTagClick?: (tag: string) => void
}) {
  const { data: systems } = useRpgSystems()
  const [importing, setImporting] = useState(false)
  const systemName = library.systemId ? systems?.find((s) => s.id === library.systemId)?.name : null

  // O card inteiro é um link; os filtros clicáveis não podem navegar.
  const filter = (fn: () => void) => (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    fn()
  }

  return (
    <div className={`lib-card ${library.liked ? 'lib-card--liked' : ''}`}>
      <Link to={`/library/${library.id}`} className="lib-card-link">
        <div className="lib-card-thumb">
          <ImageLoader
            src={library.thumbnailUrl}
            alt={library.name}
            className="lib-card-img"
            fallback={
              <div className="lib-card-placeholder">
                <span className="lib-card-placeholder-icon">
                  <IconLibrary />
                </span>
                <span className="lib-card-placeholder-type">Biblioteca</span>
              </div>
            }
          />
          {library.visibility === 'private' && <span className="lib-card-badge lib-card-badge--private">Privado</span>}
          {library.visibility === 'unlisted' && (
            <span className="lib-card-badge lib-card-badge--unlisted">Não listado</span>
          )}
          {library.iconUrl && (
            <div className="lib-card-icon">
              <ImageLoader src={library.iconUrl} alt="" className="lib-card-icon-img" />
            </div>
          )}
        </div>

        <div className="lib-card-body">
          <div className="lib-card-name">{library.name}</div>
          {library.description && <div className="lib-card-desc">{library.description}</div>}
          {library.counts && <ContentCounts counts={library.counts} />}

          {(systemName || library.tags.length > 0) && (
            <div className="lib-card-tags">
              {systemName && library.systemId && (
                <span
                  className={`lib-tag lib-tag--system${onSystemClick ? ' lib-tag--clickable' : ''}`}
                  onClick={onSystemClick && filter(() => onSystemClick(library.systemId ?? ''))}
                >
                  {systemName}
                </span>
              )}
              {library.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className={`lib-tag${onTagClick ? ' lib-tag--clickable' : ''}`}
                  onClick={onTagClick && filter(() => onTagClick(tag))}
                >
                  {tag}
                </span>
              ))}
              {library.tags.length > 3 && <span className="lib-tag lib-tag--more">+{library.tags.length - 3}</span>}
            </div>
          )}

          <div className="lib-card-stats">
            <span className="lib-card-stat" title="Curtidas">
              <IconHeart /> {library.likesCount}
            </span>
            <span
              className="lib-card-stat"
              title={`${library.reviewsCount ? library.reviewsAvg.toFixed(1) : '—'} (${library.reviewsCount} avaliações)`}
            >
              <IconStar /> {library.reviewsCount ? library.reviewsAvg.toFixed(1) : '—'}
              <span className="lib-card-stat-sub">({library.reviewsCount})</span>
            </span>
            <span className="lib-card-stat" title="Importações">
              <IconDownload /> {library.importsCount}
            </span>
          </div>
        </div>
      </Link>

      <div className="lib-card-actions">
        <button
          className={`lib-card-like-btn ${library.liked ? 'active' : ''}`}
          onClick={() => onLike?.(library)}
          title={library.liked ? 'Descurtir' : 'Curtir'}
          aria-pressed={library.liked}
          disabled={!onLike || likeBusy}
        >
          <IconHeart />
        </button>
        <button
          className="btn btn-secondary btn-sm lib-card-import-btn"
          onClick={() => setImporting(true)}
          title="Importar para campanha"
        >
          Importar
        </button>
      </div>

      {importing && (
        <ImportLibraryModal
          library={library}
          onClose={() => setImporting(false)}
          preselectedCampaignId={preselectedCampaignId}
        />
      )}
    </div>
  )
}

const COUNT_ENTRIES = [
  { key: 'creatures', icon: <IconUsers />, label: 'criaturas' },
  { key: 'items', icon: <IconBag />, label: 'itens' },
  { key: 'spells', icon: <IconBolt />, label: 'magias' },
  { key: 'maps', icon: <IconMap />, label: 'mapas' },
] as const

function ContentCounts({ counts }: { counts: NonNullable<Library['counts']> }) {
  const entries = COUNT_ENTRIES.filter((e) => counts[e.key] > 0)
  if (!entries.length) return <span className="lib-card-system lib-card-system--generic">Vazia</span>
  return (
    <div className="lib-card-counts">
      {entries.map((e) => (
        <span key={e.key} className="lib-card-count-item" title={`${counts[e.key]} ${e.label}`}>
          <span className="lib-card-count-icon">{e.icon}</span>
          {counts[e.key]}
        </span>
      ))}
    </div>
  )
}
