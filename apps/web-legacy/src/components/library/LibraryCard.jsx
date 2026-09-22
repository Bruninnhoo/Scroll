import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ImportLibraryModal } from './ImportLibraryModal';
import { ImageLoader } from '../ImageLoader';

const CONTENT_ICONS = {
  creatures: '☠',
  items:     '⚔',
  spells:    '✦',
  maps:      '◈',
};

function StarRating({ value, count }) {
  return (
    <span className="lib-card-stat" title={`${value ? value.toFixed(1) : '—'} (${count || 0} avaliações)`}>
      ★ {value ? value.toFixed(1) : '—'}
      <span className="lib-card-stat-sub">({count || 0})</span>
    </span>
  );
}

function ContentCounts({ counts = {} }) {
  const entries = [
    { key: 'creatures', icon: '☠', label: 'criaturas' },
    { key: 'items',     icon: '⚔', label: 'itens'     },
    { key: 'spells',    icon: '✦', label: 'magias'    },
    { key: 'maps',      icon: '◈', label: 'mapas'     },
  ].filter(e => (counts[e.key] || 0) > 0);

  if (entries.length === 0) {
    return <span className="lib-card-system lib-card-system--generic">Vazia</span>;
  }

  return (
    <div className="lib-card-counts">
      {entries.map(e => (
        <span key={e.key} className="lib-card-count-item" title={`${counts[e.key]} ${e.label}`}>
          <span className="lib-card-count-icon">{e.icon}</span>
          {counts[e.key]}
        </span>
      ))}
    </div>
  );
}

export function LibraryCard({ library, onLike, preselectedCampaignId, onSystemClick, onTagClick }) {
  const { user } = useAuth();
  const stats  = library.stats || {};
  const counts = library.counts || {};
  const [showImportModal, setShowImportModal] = useState(false);

  return (
    <div className={`lib-card ${library.liked_by_user ? 'lib-card--liked' : ''}`}>
      <Link to={`/library/${library.id}`} className="lib-card-link">
        {/* Thumbnail */}
        <div className="lib-card-thumb">
          <ImageLoader
            src={library.thumbnail_url}
            alt={library.name}
            className="lib-card-img"
            fallback={
              <div className="lib-card-placeholder">
                <span className="lib-card-placeholder-icon">✦</span>
                <span className="lib-card-placeholder-type">Biblioteca</span>
              </div>
            }
          />
          {library.visibility === 'private' && (
            <span className="lib-card-badge lib-card-badge--private">Privado</span>
          )}
          {library.visibility === 'unlisted' && (
            <span className="lib-card-badge lib-card-badge--unlisted">Nao listado</span>
          )}
          {library.icon_url && (
            <div className="lib-card-icon">
              <ImageLoader src={library.icon_url} alt="" className="lib-card-icon-img" />
            </div>
          )}
        </div>

        {/* Body */}
        <div className="lib-card-body">
          <div className="lib-card-name">{library.name}</div>

          {library.description && (
            <div className="lib-card-desc">{library.description}</div>
          )}

          <ContentCounts counts={counts} />

          {(library.system_name || Array.isArray(library.tags) && library.tags.length > 0) && (
            <div className="lib-card-tags">
              {library.system_name && (
                <span
                  className={`lib-tag lib-tag--system${onSystemClick ? ' lib-tag--clickable' : ''}`}
                  onClick={onSystemClick ? (e) => { e.preventDefault(); e.stopPropagation(); onSystemClick(library.system_id, library.system_name); } : undefined}
                >
                  {library.system_name}
                </span>
              )}
              {Array.isArray(library.tags) && library.tags.slice(0, 3).map(tag => (
                <span
                  key={tag}
                  className={`lib-tag${onTagClick ? ' lib-tag--clickable' : ''}`}
                  onClick={onTagClick ? (e) => { e.preventDefault(); e.stopPropagation(); onTagClick(tag); } : undefined}
                >
                  {tag}
                </span>
              ))}
              {Array.isArray(library.tags) && library.tags.length > 3 && (
                <span className="lib-tag lib-tag--more">+{library.tags.length - 3}</span>
              )}
            </div>
          )}

          <div className="lib-card-stats">
            <span className="lib-card-stat" title="Curtidas">
              ♥ {stats.likes_count || 0}
            </span>
            <StarRating value={stats.reviews_avg} count={stats.reviews_count} />
            <span className="lib-card-stat" title="Importações">
              ⬇ {stats.imports_count || 0}
            </span>
          </div>
        </div>
      </Link>

      {/* Actions */}
      <div className="lib-card-actions">
        <button
          className={`lib-card-like-btn ${library.liked_by_user ? 'active' : ''}`}
          onClick={() => onLike && onLike(library)}
          title={library.liked_by_user ? 'Descurtir' : 'Curtir'}
          disabled={!user}
        >
          {library.liked_by_user ? '♥' : '♡'}
        </button>
        {user && (
          <button
            className="btn btn-secondary btn-sm lib-card-import-btn"
            onClick={e => { e.preventDefault(); e.stopPropagation(); setShowImportModal(true); }}
            title="Importar para campanha"
          >
            Importar
          </button>
        )}
      </div>

      {showImportModal && (
        <ImportLibraryModal
          library={library}
          onClose={() => setShowImportModal(false)}
          preselectedCampaignId={preselectedCampaignId}
        />
      )}
    </div>
  );
}
