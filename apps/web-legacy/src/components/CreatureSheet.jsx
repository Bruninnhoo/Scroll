import { useEffect } from 'react';
import { createPortal } from 'react-dom';

/* ─── Helpers ─────────────────────────────────────────────────── */

const ACTION_TYPE_LABELS = {
  attack:    'Ataque',
  ability:   'Habilidade',
  reaction:  'Reação',
  legendary: 'Lendário',
};

function ActionBadge({ type }) {
  if (!type) return null;
  return (
    <span className={`creature-sheet-action-badge creature-sheet-action-badge--${type}`}>
      {ACTION_TYPE_LABELS[type] || type}
    </span>
  );
}

function SectionDivider({ label }) {
  return (
    <div className="creature-sheet-divider">
      <span className="creature-sheet-divider-label">{label}</span>
    </div>
  );
}

function DefenseGroup({ label, items }) {
  if (!Array.isArray(items) || items.length === 0) return null;
  return (
    <div className="creature-sheet-defense-group">
      <span className="creature-sheet-defense-label">{label}</span>
      <div className="creature-sheet-defense-pills">
        {items.map((item, i) => (
          <span key={i} className="creature-sheet-defense-pill">{item}</span>
        ))}
      </div>
    </div>
  );
}

function StatsGrid({ stats }) {
  if (!stats || typeof stats !== 'object') return null;
  const entries = Object.entries(stats).filter(([, v]) => v !== null && v !== undefined && v !== '');
  if (entries.length === 0) return null;
  return (
    <div className="creature-sheet-stats-grid">
      {entries.map(([key, value]) => (
        <div key={key} className="creature-sheet-stat-box">
          <span className="creature-sheet-stat-key">{key}</span>
          <span className="creature-sheet-stat-value">{String(value)}</span>
        </div>
      ))}
    </div>
  );
}

/* ─── Seção de adaptação de sistema ─────────────────────────────── */

function SystemAdaptation({ adaptation }) {
  const { system_name, stats, actions, special_abilities, defenses, loot_table } = adaptation;

  const hasStats          = stats && Object.keys(stats).length > 0;
  const hasActions        = Array.isArray(actions) && actions.length > 0;
  const hasAbilities      = Array.isArray(special_abilities) && special_abilities.length > 0;
  const hasDefenses       = defenses && (
    (defenses.immunities?.length > 0) ||
    (defenses.resistances?.length > 0) ||
    (defenses.vulnerabilities?.length > 0) ||
    (defenses.condition_immunities?.length > 0)
  );
  const hasLoot           = Array.isArray(loot_table) && loot_table.length > 0;

  return (
    <div className="creature-sheet-adaptation">
      {system_name && (
        <div className="creature-sheet-system-name">{system_name}</div>
      )}

      {/* Stats block */}
      {hasStats && (
        <>
          <StatsGrid stats={stats} />
        </>
      )}

      {/* Ações */}
      {hasActions && (
        <div className="creature-sheet-block">
          <SectionDivider label="Ações" />
          <div className="creature-sheet-actions-list">
            {actions.map((action, i) => (
              <div key={i} className="creature-sheet-action-card">
                <div className="creature-sheet-action-header">
                  <span className="creature-sheet-action-name">{action.name}</span>
                  <div className="creature-sheet-action-badges">
                    <ActionBadge type={action.type} />
                    {action.recharge && (
                      <span className="creature-sheet-recharge">Recarga {action.recharge}</span>
                    )}
                  </div>
                </div>
                {(action.damage || action.damage_type) && (
                  <div className="creature-sheet-action-damage">
                    {action.damage && <span>{action.damage}</span>}
                    {action.damage_type && (
                      <span className="creature-sheet-damage-type">{action.damage_type}</span>
                    )}
                  </div>
                )}
                {action.description && (
                  <p className="creature-sheet-action-desc">{action.description}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Habilidades Especiais */}
      {hasAbilities && (
        <div className="creature-sheet-block">
          <SectionDivider label="Habilidades Especiais" />
          <div className="creature-sheet-abilities-list">
            {special_abilities.map((ability, i) => (
              <div key={i} className="creature-sheet-ability-item">
                <span className="creature-sheet-ability-name">{ability.name}.</span>
                {' '}
                {ability.description && (
                  <span className="creature-sheet-ability-desc">{ability.description}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Defesas */}
      {hasDefenses && (
        <div className="creature-sheet-block">
          <SectionDivider label="Defesas" />
          <div className="creature-sheet-defenses">
            <DefenseGroup label="Imunidades a Dano"     items={defenses.immunities} />
            <DefenseGroup label="Resistências"           items={defenses.resistances} />
            <DefenseGroup label="Vulnerabilidades"       items={defenses.vulnerabilities} />
            <DefenseGroup label="Imunidades a Condições" items={defenses.condition_immunities} />
          </div>
        </div>
      )}

      {/* Loot */}
      {hasLoot && (
        <div className="creature-sheet-block">
          <SectionDivider label="Loot" />
          <div className="creature-sheet-loot-list">
            {loot_table.map((entry, i) => (
              <div key={i} className="creature-sheet-loot-item">
                <span className="creature-sheet-loot-name">{entry.name}</span>
                {entry.drop_chance != null && (
                  <span className="creature-sheet-loot-chance">{entry.drop_chance}%</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Componente principal ───────────────────────────────────────── */

/**
 * CreatureSheet — modal de ficha de criatura no estilo grimório/RPG.
 *
 * @param {{ creature: object, onClose: () => void }} props
 */
export function CreatureSheet({ creature, onClose }) {
  // Fechar com Escape
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  // Travar scroll da página
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  if (!creature) return null;

  const hasLore        = creature.lore?.trim();
  const hasVisual      = creature.visual_description?.trim();
  const hasPersonality = creature.personality?.trim();
  const hasNarrative   = hasLore || hasVisual || hasPersonality;

  const adaptations = Array.isArray(creature.system_adaptations)
    ? creature.system_adaptations.filter(Boolean)
    : [];

  const tokenImage = creature.token?.image_url || creature.token?.thumbnail_url;
  const artImage   = creature.thumbnail_url;
  const heroImage  = tokenImage || artImage;
  const borderColor = creature.token?.border_color || 'var(--gold-dim)';

  const sizeLabel = creature.size > 1 ? `${creature.size}×${creature.size} casas` : '1×1 casa';

  const systemName = adaptations.length > 0 ? adaptations[0].system_name : null;

  const content = (
    <div
      className="creature-sheet-overlay"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label={`Ficha de ${creature.name}`}
    >
      <div className="creature-sheet-card">

        {/* Botão fechar */}
        <button
          className="creature-sheet-close"
          onClick={onClose}
          aria-label="Fechar ficha"
        >
          ×
        </button>

        {/* ── Cabeçalho ── */}
        <header className="creature-sheet-header">
          <div
            className="creature-sheet-token"
            style={{ borderColor }}
          >
            {heroImage ? (
              <img src={heroImage} alt={creature.name} className="creature-sheet-token-img" />
            ) : (
              <span className="creature-sheet-token-placeholder">☠</span>
            )}
          </div>

          <div className="creature-sheet-header-info">
            <h2 className="creature-sheet-name">{creature.name}</h2>

            <div className="creature-sheet-header-meta">
              <span className="creature-sheet-size-label">
                Tamanho: <strong>{sizeLabel}</strong>
              </span>
              {systemName && (
                <span className="creature-sheet-system-badge">{systemName}</span>
              )}
            </div>

            {Array.isArray(creature.tags) && creature.tags.length > 0 && (
              <div className="creature-sheet-tags">
                {creature.tags.map((tag) => (
                  <span key={tag} className="lib-tag">{tag}</span>
                ))}
              </div>
            )}
          </div>
        </header>

        {/* Linha ornamental sob o header */}
        <div className="creature-sheet-ornament" />

        {/* ── Seção narrativa ── */}
        {hasNarrative && (
          <section className="creature-sheet-narrative">
            {hasLore && (
              <div className="creature-sheet-narrative-block">
                <h3 className="creature-sheet-narrative-title">Lore</h3>
                <p className="creature-sheet-narrative-text">{creature.lore}</p>
              </div>
            )}
            {hasVisual && (
              <div className="creature-sheet-narrative-block">
                <h3 className="creature-sheet-narrative-title">Descrição Visual</h3>
                <p className="creature-sheet-narrative-text">{creature.visual_description}</p>
              </div>
            )}
            {hasPersonality && (
              <div className="creature-sheet-narrative-block">
                <h3 className="creature-sheet-narrative-title">Personalidade</h3>
                <p className="creature-sheet-narrative-text">{creature.personality}</p>
              </div>
            )}
          </section>
        )}

        {/* ── Seção de mecânicas ── */}
        {adaptations.length > 0 && (
          <section className="creature-sheet-mechanics">
            <div className="creature-sheet-mechanics-header">
              <span className="creature-sheet-mechanics-title">Mecânicas</span>
            </div>
            {adaptations.map((adaptation, i) => (
              <SystemAdaptation key={i} adaptation={adaptation} />
            ))}
          </section>
        )}

      </div>
    </div>
  );

  return createPortal(content, document.body);
}
