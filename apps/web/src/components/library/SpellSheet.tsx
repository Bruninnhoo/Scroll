import type { SchemaField } from '@scrollforge/shared'
import type { LibrarySpell, SystemAdaptation } from '../../api/types'
import { useRpgSystems } from '../../hooks/useRpgSystems'
import { adaptationName, formatStat, isBlank, Narrative, schemaFor, SectionDivider, SheetFrame, SheetStats } from './CreatureSheet'

const SCHOOL_ICONS: Record<string, string> = {
  Abjuração: '🛡',
  Conjuração: '✦',
  Adivinhação: '👁',
  Encantamento: '💫',
  Evocação: '🔥',
  Ilusão: '🌀',
  Necromancia: '💀',
  Transmutação: '⚗',
}

// Layout de grimório para as chaves do `spellSchema` do seed D&D 5e; o resto cai na grade genérica.
const CASTING = ['casting_time', 'reaction_trigger', 'range', 'duration'] as const
const MECHANICS = ['save_attribute', 'damage', 'damage_type', 'healing', 'area_shape', 'area_size'] as const
const FALLBACK_LABELS: Record<string, string> = {
  casting_time: 'Tempo',
  reaction_trigger: 'Gatilho',
  range: 'Alcance',
  duration: 'Duração',
  save_attribute: 'Resistência',
  damage: 'Dano',
  damage_type: 'Tipo',
  healing: 'Cura',
  area_shape: 'Área',
  area_size: 'Tamanho',
}
const LAID_OUT = [
  ...CASTING,
  ...MECHANICS,
  'spell_level',
  'school',
  'ritual',
  'concentration',
  'component_verbal',
  'component_somatic',
  'component_material',
  'material_consumed',
  'material_description',
  'material_cost',
  'half_on_save',
  'higher_levels',
  'classes',
]

const ORDINALS = ['', '1º', '2º', '3º', '4º', '5º', '6º', '7º', '8º', '9º']
const levelLabel = (level: unknown) => {
  const n = Number(level)
  return n === 0 ? 'Truque' : `${ORDINALS[n] ?? `${n}º`} Nível`
}

function SpellAdaptation({ adaptation, name, fields }: { adaptation: SystemAdaptation; name: string | null; fields: SchemaField[] }) {
  const s = adaptation.stats
  const label = (k: string) => fields.find((f) => f.key === k)?.label ?? FALLBACK_LABELS[k] ?? k
  const school = typeof s.school === 'string' ? s.school : null
  const components = (
    [
      ['component_verbal', 'V'],
      ['component_somatic', 'S'],
      ['component_material', 'M'],
    ] as const
  )
    .filter(([k]) => s[k] === true)
    .map(([, c]) => c)
  const casting = CASTING.filter((k) => !isBlank(s[k]))
  const mechanics = MECHANICS.filter((k) => !isBlank(s[k]))
  const classes = Array.isArray(s.classes) ? s.classes.map(String) : []

  return (
    <div className="spell-sheet-adaptation">
      {name && <div className="spell-sheet-system-badge">{name}</div>}

      <div className="spell-sheet-identity">
        {!isBlank(s.spell_level) && <span className="spell-sheet-level-badge">{levelLabel(s.spell_level)}</span>}
        {school && (
          <span className="spell-sheet-school">
            <span className="spell-sheet-school-icon">{SCHOOL_ICONS[school] ?? '✦'}</span>
            {school}
          </span>
        )}
        {s.ritual === true && <span className="spell-sheet-ritual-badge">Ritual</span>}
        {s.concentration === true && <span className="spell-sheet-concentration-badge">Concentração</span>}
      </div>

      {casting.length > 0 && (
        <div className="spell-sheet-casting-block">
          {casting.map((k) => (
            <div
              key={k}
              className={`spell-sheet-casting-stat${k === 'reaction_trigger' ? ' spell-sheet-casting-stat--wide' : ''}`}
            >
              <span className="spell-sheet-casting-label">{label(k)}</span>
              <span className="spell-sheet-casting-value">{formatStat(s[k])}</span>
            </div>
          ))}
        </div>
      )}

      {(components.length > 0 || !isBlank(s.material_description)) && (
        <div className="spell-sheet-components-block">
          {components.length > 0 && (
            <div className="spell-sheet-components-badges">
              {components.map((c) => (
                <span key={c} className="spell-sheet-component-badge">
                  {c}
                </span>
              ))}
              {s.material_consumed === true && (
                <span className="spell-sheet-component-badge spell-sheet-component-badge--consumed">Consumido</span>
              )}
            </div>
          )}
          {!isBlank(s.material_description) && (
            <p className="spell-sheet-material-desc">
              <em>Material:</em> {formatStat(s.material_description)}
              {!isBlank(s.material_cost) && ` (${formatStat(s.material_cost)} po)`}
            </p>
          )}
        </div>
      )}

      {mechanics.length > 0 && (
        <div className="spell-sheet-mechanics-block">
          {mechanics.map((k) => (
            <div key={k} className="spell-sheet-mechanic-stat">
              <span className="spell-sheet-casting-label">{label(k)}</span>
              <span className="spell-sheet-casting-value">{formatStat(s[k])}</span>
            </div>
          ))}
          {s.half_on_save === true && (
            <div className="spell-sheet-mechanic-stat">
              <span className="spell-sheet-casting-label">Metade no Sucesso</span>
              <span className="spell-sheet-casting-value">Sim</span>
            </div>
          )}
        </div>
      )}

      {!isBlank(s.higher_levels) && (
        <div className="spell-sheet-higher-levels">
          <span className="spell-sheet-section-title">Em Níveis Superiores</span>
          <p className="spell-sheet-higher-levels-text">{formatStat(s.higher_levels)}</p>
        </div>
      )}

      {classes.length > 0 && (
        <div className="spell-sheet-classes-block">
          <span className="spell-sheet-section-title">Classes</span>
          <div className="spell-sheet-classes-list">
            {classes.map((c) => (
              <span key={c} className="lib-tag">
                {c}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Sistemas com outro `spellSchema`: campos fora do layout acima, com os rótulos do schema. */}
      {Object.keys(s).some((k) => !LAID_OUT.includes(k) && !isBlank(s[k])) && (
        <div className="creature-sheet-block">
          <SectionDivider label="Atributos" />
          <SheetStats stats={s} fields={fields} skip={LAID_OUT} />
        </div>
      )}
    </div>
  )
}

export function SpellSheet({ spell, onClose }: { spell: LibrarySpell; onClose: () => void }) {
  const { data: systems } = useRpgSystems()
  const firstSchool = spell.systemAdaptations[0]?.stats.school
  const icon = (typeof firstSchool === 'string' && SCHOOL_ICONS[firstSchool]) || '✦'

  return (
    <SheetFrame
      title={spell.name}
      onClose={onClose}
      tags={spell.tags}
      cardClass="spell-sheet-card"
      token={
        <div className="creature-sheet-token spell-sheet-token" style={{ borderColor: 'var(--gold-dim)' }}>
          {spell.thumbnailUrl ? (
            <img src={spell.thumbnailUrl} alt={spell.name} className="creature-sheet-token-img" />
          ) : (
            <span className="creature-sheet-token-placeholder spell-sheet-token-icon">{icon}</span>
          )}
        </div>
      }
    >
      <Narrative blocks={[['Descrição', spell.description]]} />
      {spell.systemAdaptations.length > 0 && (
        <section className="creature-sheet-mechanics">
          <div className="creature-sheet-mechanics-header">
            <span className="creature-sheet-mechanics-title">Mecânicas</span>
          </div>
          {spell.systemAdaptations.map((a) => (
            <SpellAdaptation
              key={a.id}
              adaptation={a}
              name={adaptationName(a, systems)}
              fields={schemaFor(a, systems, 'spellSchema')}
            />
          ))}
        </section>
      )}
    </SheetFrame>
  )
}
