import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { rpgSystemsApi } from '../api/rpgSystems';

const CATEGORY_LABELS = {
  weapon:     'Arma',
  armor:      'Armadura',
  potion:     'Poção',
  scroll:     'Pergaminho',
  wondrous:   'Item Maravilhoso',
  consumable: 'Consumível',
  misc:       'Outro',
};

const CATEGORY_ICONS = {
  weapon:     '⚔',
  armor:      '🛡',
  potion:     '⚗',
  scroll:     '📜',
  wondrous:   '✦',
  consumable: '◈',
  misc:       '◆',
};

const formatValue = (value) => {
  if (value === true  || value === 'true')  return 'Sim';
  if (value === false || value === 'false') return 'Não';
  return String(value);
};

function StatsGrid({ stats, labelMap = {} }) {
  if (!stats || typeof stats !== 'object') return null;
  const entries = Object.entries(stats).filter(([, v]) => v !== null && v !== undefined && v !== '');
  if (entries.length === 0) return null;
  return (
    <div className="item-sheet-stats-grid">
      {entries.map(([key, value]) => (
        <div key={key} className="creature-sheet-stat-box item-sheet-stat-box">
          <span className="creature-sheet-stat-key item-sheet-stat-key">
            {labelMap[key] || key}
          </span>
          <span className="creature-sheet-stat-value item-sheet-stat-value">
            {formatValue(value)}
          </span>
        </div>
      ))}
    </div>
  );
}

function SystemAdaptation({ adaptation, systems }) {
  const { system_name, system_id, stats } = adaptation;
  const hasStats = stats && Object.keys(stats).length > 0;

  const labelMap = (() => {
    const sys = systems.find(s => s.id === system_id);
    if (!sys?.item_schema) return {};
    return Object.fromEntries(sys.item_schema.map(f => [f.key, f.label]));
  })();

  return (
    <div className="creature-sheet-adaptation">
      {system_name && (
        <div className="creature-sheet-system-name">{system_name}</div>
      )}
      {hasStats && <StatsGrid stats={stats} labelMap={labelMap} />}
    </div>
  );
}

export function ItemSheet({ item, onClose }) {
  const [systems, setSystems] = useState([]);

  useEffect(() => {
    rpgSystemsApi.list().then(res => setSystems(res.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  if (!item) return null;

  const hasDescription = item.description?.trim();
  const adaptations    = Array.isArray(item.system_adaptations)
    ? item.system_adaptations.filter(Boolean)
    : [];

  const categoryLabel = CATEGORY_LABELS[item.category] || item.category || 'Item';
  const categoryIcon  = CATEGORY_ICONS[item.category] || '◆';
  const systemName    = adaptations.length > 0 ? adaptations[0].system_name : null;

  const content = (
    <div
      className="creature-sheet-overlay"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label={`Ficha de ${item.name}`}
    >
      <div className="creature-sheet-card">

        <button
          className="creature-sheet-close"
          onClick={onClose}
          aria-label="Fechar ficha"
        >
          ×
        </button>

        <header className="creature-sheet-header">
          <div className="creature-sheet-token" style={{ borderColor: 'var(--gold-dim)' }}>
            {item.thumbnail_url ? (
              <img src={item.thumbnail_url} alt={item.name} className="creature-sheet-token-img" />
            ) : (
              <span className="creature-sheet-token-placeholder">{categoryIcon}</span>
            )}
          </div>

          <div className="creature-sheet-header-info">
            <h2 className="creature-sheet-name">{item.name}</h2>

            <div className="creature-sheet-header-meta">
              <span className="creature-sheet-size-label">
                Categoria: <strong>{categoryLabel}</strong>
              </span>
              {systemName && (
                <span className="item-sheet-badge">{systemName}</span>
              )}
              {item.starter_item && (
                <span className="item-sheet-badge">Item Inicial</span>
              )}
            </div>

            {Array.isArray(item.tags) && item.tags.length > 0 && (
              <div className="creature-sheet-tags">
                {item.tags.map((tag) => (
                  <span key={tag} className="lib-tag">{tag}</span>
                ))}
              </div>
            )}
          </div>
        </header>

        <div className="creature-sheet-ornament" />

        {hasDescription && (
          <section className="creature-sheet-narrative">
            <div className="creature-sheet-narrative-block">
              <h3 className="creature-sheet-narrative-title">Descrição</h3>
              <p className="creature-sheet-narrative-text">{item.description}</p>
            </div>
          </section>
        )}

        {adaptations.length > 0 && (
          <section className="creature-sheet-mechanics">
            <div className="creature-sheet-mechanics-header">
              <span className="creature-sheet-mechanics-title">Mecânicas</span>
            </div>
            {adaptations.map((adaptation, i) => (
              <SystemAdaptation key={i} adaptation={adaptation} systems={systems} />
            ))}
          </section>
        )}

      </div>
    </div>
  );

  return createPortal(content, document.body);
}
