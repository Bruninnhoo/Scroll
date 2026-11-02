import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Library } from '../../api/types'
import { useRpgSystems } from '../../hooks/useRpgSystems'
import { IconClaw, IconDownload, IconHeart, IconLibrary, IconMap, IconSpell, IconStar, IconSword } from '../Icons'
import { ImageLoader } from '../ImageLoader'
import { ImportLibraryModal } from '../ImportLibraryModal'

/** Iniciais para a capa sem imagem (mesma convenção das campanhas). */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')

export const VISIBILITY_LABEL = { public: null, private: 'Privada', unlisted: 'Não listada' } as const

const COUNT_ENTRIES = [
  { key: 'creatures', icon: <IconClaw />, one: 'criatura', many: 'criaturas' },
  { key: 'items', icon: <IconSword />, one: 'item', many: 'itens' },
  { key: 'spells', icon: <IconSpell />, one: 'magia', many: 'magias' },
  { key: 'maps', icon: <IconMap />, one: 'mapa', many: 'mapas' },
] as const

type CoverSource = Pick<Library, 'thumbnailUrl' | 'previews' | 'counts'>

/**
 * Capa de biblioteca: a imagem que o criador escolheu; senão um mosaico do próprio conteúdo;
 * senão o padrão do tipo que domina (hexágonos para mapas, dados para o resto) com o ícone dele.
 */
export function LibraryCoverArt({ library, imgClassName = 'lib-card-img' }: { library: CoverSource; imgClassName?: string }) {
  const previews = library.previews ?? []
  if (library.thumbnailUrl)
    return <ImageLoader src={library.thumbnailUrl} alt="" className={imgClassName} fallback={<CoverPattern counts={library.counts} />} />
  if (previews.length > 0)
    return (
      <div className={`lib-mosaic lib-mosaic--${Math.min(previews.length, 4)}`} aria-hidden>
        {previews.slice(0, 4).map((src) => (
          <img key={src} src={src} alt="" loading="lazy" />
        ))}
      </div>
    )
  return <CoverPattern counts={library.counts} />
}

function CoverPattern({ counts }: { counts?: CoverSource['counts'] }) {
  const top = counts ? COUNT_ENTRIES.reduce((a, b) => (counts[b.key] > counts[a.key] ? b : a)) : null
  const kind = top && counts && counts[top.key] > 0 ? top : null
  return (
    <span className={`lib-cover-pattern lib-cover-pattern--${kind?.key === 'maps' ? 'hex' : 'dice'}`} aria-hidden>
      {kind ? kind.icon : <IconLibrary />}
    </span>
  )
}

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
  const badge = VISIBILITY_LABEL[library.visibility]

  // O card inteiro é um link; os filtros clicáveis não podem navegar.
  const filter = (fn: () => void) => (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    fn()
  }

  return (
    <article className={`lib-card${library.iconUrl ? ' lib-card--iconed' : ''}`}>
      <Link to={`/library/${library.id}`} className="lib-card-link" aria-label={library.name}>
        <div className="lib-card-cover">
          <LibraryCoverArt library={library} />
          {badge && <span className="lib-card-badge">{badge}</span>}
          {library.iconUrl && (
            <span className="lib-card-icon">
              <ImageLoader src={library.iconUrl} alt="" className="lib-card-icon-img" />
            </span>
          )}
        </div>

        <div className="lib-card-body">
          <h3 className="lib-card-name">{library.name}</h3>
          {library.description && <p className="lib-card-desc">{library.description}</p>}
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
        </div>
      </Link>

      <div className="lib-card-foot">
        <div className="lib-card-stats">
          <span className="lib-card-stat" title={`${library.likesCount} curtidas`}>
            <IconHeart /> {library.likesCount}
          </span>
          <span
            className="lib-card-stat"
            title={library.reviewsCount ? `Nota ${library.reviewsAvg.toFixed(1)} em ${library.reviewsCount} avaliações` : 'Sem avaliações'}
          >
            <IconStar /> {library.reviewsCount ? library.reviewsAvg.toFixed(1) : '—'}
            {library.reviewsCount > 0 && <span className="lib-card-stat-sub">({library.reviewsCount})</span>}
          </span>
          <span className="lib-card-stat" title={`${library.importsCount} importações`}>
            <IconDownload /> {library.importsCount}
          </span>
        </div>
        <button
          type="button"
          className="lib-like"
          onClick={() => onLike?.(library)}
          title={library.liked ? 'Descurtir' : 'Curtir'}
          aria-label={library.liked ? 'Descurtir' : 'Curtir'}
          aria-pressed={library.liked}
          disabled={!onLike || likeBusy}
        >
          <IconHeart />
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setImporting(true)}>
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
    </article>
  )
}

function ContentCounts({ counts }: { counts: NonNullable<Library['counts']> }) {
  const entries = COUNT_ENTRIES.filter((e) => counts[e.key] > 0)
  if (!entries.length) {
    return (
      <div className="lib-card-counts">
        <span className="lib-card-count lib-card-count--empty">Sem conteúdo ainda</span>
      </div>
    )
  }
  return (
    <div className="lib-card-counts">
      {entries.map((e) => (
        <span key={e.key} className="lib-card-count">
          {e.icon}
          {counts[e.key]} {counts[e.key] === 1 ? e.one : e.many}
        </span>
      ))}
    </div>
  )
}
