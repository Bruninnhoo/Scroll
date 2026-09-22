import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { rpgSystemsApi } from '../api/rpgSystems';

const SCHOOL_ICONS = {
  'Abjuração':    '🛡',
  'Conjuração':   '✦',
  'Adivinhação':  '👁',
  'Encantamento': '💫',
  'Evocação':     '🔥',
  'Ilusão':       '🌀',
  'Necromancia':  '💀',
  'Transmutação': '⚗',
};

const GROUP_LABELS = {
  header:     'Identificação',
  casting:    'Conjuração',
  components: 'Componentes',
  duration:   'Duração',
  mechanics:  'Mecânicas',
  scaling:    'Em Níveis Superiores',
  access:     'Classes',
};

const GROUP_ORDER = ['header', 'casting', 'components', 'duration', 'mechanics', 'scaling', 'access'];

function spellLevelLabel(level) {
  if (level === 0 || level === '0') return 'Truque';
  const n = Number(level);
  const ordinals = ['', '1º', '2º', '3º', '4º', '5º', '6º', '7º', '8º', '9º'];
  return `${ordinals[n] || n + 'º'} Nível`;
}

function boolLabel(v) {
  if (v === true  || v === 'true')  return 'Sim';
  if (v === false || v === 'false') return 'Não';
  return null;
}

function isEmpty(v) {
  return v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
}

function SpellAdaptation({ adaptation, schema }) {
  const stats = adaptation.stats || {};

  const fieldsByGroup = {};
  schema.forEach(f => {
    if (!fieldsByGroup[f.group]) fieldsByGroup[f.group] = [];
    fieldsByGroup[f.group].push(f);
  });

  const school       = stats.school;
  const spellLevel   = stats.spell_level ?? stats.spell_level;
  const ritual       = stats.ritual;
  const concentration = stats.concentration;

  const components = [];
  if (stats.component_verbal)   components.push('V');
  if (stats.component_somatic)  components.push('S');
  if (stats.component_material) components.push('M');

  const classes = stats.classes;

  return (
    <div className="spell-sheet-adaptation">
      {adaptation.system_name && (
        <div className="spell-sheet-system-badge">{adaptation.system_name}</div>
      )}

      {/* Header strip: level + school + ritual */}
      <div className="spell-sheet-identity">
        {!isEmpty(spellLevel) && (
          <span className="spell-sheet-level-badge">{spellLevelLabel(spellLevel)}</span>
        )}
        {school && (
          <span className="spell-sheet-school">
            <span className="spell-sheet-school-icon">{SCHOOL_ICONS[school] || '✦'}</span>
            {school}
          </span>
        )}
        {ritual && (
          <span className="spell-sheet-ritual-badge">Ritual</span>
        )}
        {concentration && (
          <span className="spell-sheet-concentration-badge">Concentração</span>
        )}
      </div>

      {/* Casting block */}
      {(stats.casting_time || stats.range) && (
        <div className="spell-sheet-casting-block">
          {stats.casting_time && (
            <div className="spell-sheet-casting-stat">
              <span className="spell-sheet-casting-label">Tempo</span>
              <span className="spell-sheet-casting-value">{stats.casting_time}</span>
            </div>
          )}
          {stats.reaction_trigger && (
            <div className="spell-sheet-casting-stat spell-sheet-casting-stat--wide">
              <span className="spell-sheet-casting-label">Gatilho</span>
              <span className="spell-sheet-casting-value">{stats.reaction_trigger}</span>
            </div>
          )}
          {stats.range && (
            <div className="spell-sheet-casting-stat">
              <span className="spell-sheet-casting-label">Alcance</span>
              <span className="spell-sheet-casting-value">{stats.range}</span>
            </div>
          )}
          {stats.duration && (
            <div className="spell-sheet-casting-stat">
              <span className="spell-sheet-casting-label">Duração</span>
              <span className="spell-sheet-casting-value">{stats.duration}</span>
            </div>
          )}
        </div>
      )}

      {/* Components row */}
      {(components.length > 0 || stats.material_description) && (
        <div className="spell-sheet-components-block">
          {components.length > 0 && (
            <div className="spell-sheet-components-badges">
              {components.map(c => (
                <span key={c} className="spell-sheet-component-badge">{c}</span>
              ))}
              {stats.material_consumed && (
                <span className="spell-sheet-component-badge spell-sheet-component-badge--consumed">Consumido</span>
              )}
            </div>
          )}
          {stats.material_description && (
            <p className="spell-sheet-material-desc">
              <em>Material:</em> {stats.material_description}
              {stats.material_cost ? ` (${stats.material_cost} po)` : ''}
            </p>
          )}
        </div>
      )}

      {/* Mechanics */}
      {(() => {
        const mechFields = ['save_attribute', 'damage', 'damage_type', 'healing', 'area_shape', 'area_size'];
        const mechLabels = { save_attribute: 'Resistência', damage: 'Dano', damage_type: 'Tipo', healing: 'Cura', area_shape: 'Área', area_size: 'Tamanho' };
        const present = mechFields.filter(k => !isEmpty(stats[k]));
        if (present.length === 0) return null;
        return (
          <div className="spell-sheet-mechanics-block">
            {present.map(k => (
              <div key={k} className="spell-sheet-mechanic-stat">
                <span className="spell-sheet-casting-label">{mechLabels[k]}</span>
                <span className="spell-sheet-casting-value">{stats[k]}</span>
              </div>
            ))}
            {stats.half_on_save && (
              <div className="spell-sheet-mechanic-stat">
                <span className="spell-sheet-casting-label">Metade no Sucesso</span>
                <span className="spell-sheet-casting-value">Sim</span>
              </div>
            )}
          </div>
        );
      })()}

      {/* Higher levels */}
      {stats.higher_levels && (
        <div className="spell-sheet-higher-levels">
          <span className="spell-sheet-section-title">Em Níveis Superiores</span>
          <p className="spell-sheet-higher-levels-text">{stats.higher_levels}</p>
        </div>
      )}

      {/* Classes */}
      {Array.isArray(classes) && classes.length > 0 && (
        <div className="spell-sheet-classes-block">
          <span className="spell-sheet-section-title">Classes</span>
          <div className="spell-sheet-classes-list">
            {classes.map(c => (
              <span key={c} className="lib-tag">{c}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function SpellSheet({ spell, onClose }) {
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

  if (!spell) return null;

  const adaptations = Array.isArray(spell.system_adaptations)
    ? spell.system_adaptations.filter(Boolean)
    : [];

  const firstStats   = adaptations[0]?.stats || {};
  const school       = firstStats.school;
  const schoolIcon   = SCHOOL_ICONS[school] || '✦';

  const getSchema = (adaptation) => {
    const sys = systems.find(s => s.id === adaptation.system_id);
    return sys?.spell_schema || [];
  };

  return createPortal(
    <div
      className="creature-sheet-overlay"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label={`Ficha de ${spell.name}`}
    >
      <div className="creature-sheet-card spell-sheet-card">

        <button
          className="creature-sheet-close"
          onClick={onClose}
          aria-label="Fechar ficha"
        >
          ×
        </button>

        <header className="creature-sheet-header">
          <div className="creature-sheet-token spell-sheet-token" style={{ borderColor: 'var(--gold-dim)' }}>
            {spell.thumbnail_url ? (
              <img src={spell.thumbnail_url} alt={spell.name} className="creature-sheet-token-img" />
            ) : (
              <span className="creature-sheet-token-placeholder spell-sheet-token-icon">{schoolIcon}</span>
            )}
          </div>

          <div className="creature-sheet-header-info">
            <h2 className="creature-sheet-name">{spell.name}</h2>

            {Array.isArray(spell.tags) && spell.tags.length > 0 && (
              <div className="creature-sheet-tags">
                {spell.tags.map(tag => (
                  <span key={tag} className="lib-tag">{tag}</span>
                ))}
              </div>
            )}
          </div>
        </header>

        <div className="creature-sheet-ornament" />

        {spell.description?.trim() && (
          <section className="creature-sheet-narrative">
            <div className="creature-sheet-narrative-block">
              <h3 className="creature-sheet-narrative-title">Descrição</h3>
              <p className="creature-sheet-narrative-text">{spell.description}</p>
            </div>
          </section>
        )}

        {adaptations.length > 0 && (
          <section className="creature-sheet-mechanics">
            <div className="creature-sheet-mechanics-header">
              <span className="creature-sheet-mechanics-title">Mecânicas</span>
            </div>
            {adaptations.map((adaptation, i) => (
              <SpellAdaptation
                key={i}
                adaptation={adaptation}
                schema={getSchema(adaptation)}
              />
            ))}
          </section>
        )}

      </div>
    </div>,
    document.body
  );
}
