import type { SchemaField } from '@scrollforge/shared'
import type { LibrarySpell, SystemAdaptation } from '../../api/types'
import { useRpgSystems } from '../../hooks/useRpgSystems'
import { IconSpell } from '../Icons'
import { formatStat, isBlank, Mechanics, Narrative, Portrait, schemaFor, SheetFrame, SheetStats } from './CreatureSheet'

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

function Tiles({ keys, stats, label }: { keys: readonly string[]; stats: Record<string, unknown>; label: (k: string) => string }) {
  return (
    <div className="sheet-tiles sheet-tiles-auto">
      {keys.map((k) => (
        <div key={k} className="sheet-tile">
          <span className="sheet-tile-value is-small is-text">{formatStat(stats[k])}</span>
          <span className="sheet-tile-label">{label(k)}</span>
        </div>
      ))}
    </div>
  )
}

function SpellAdaptation({ adaptation, fields }: { adaptation: SystemAdaptation; fields: SchemaField[] }) {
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
    <>
      <div className="lib-sheet-tags">
        {!isBlank(s.spell_level) && <span className="lib-tag lib-tag--accent">{levelLabel(s.spell_level)}</span>}
        {school && <span className="lib-tag">{school}</span>}
        {s.ritual === true && <span className="lib-tag">Ritual</span>}
        {s.concentration === true && <span className="lib-tag lib-tag--primary">Concentração</span>}
        {components.map((c) => (
          <span key={c} className="lib-tag lib-tag--teal" aria-label={`Componente ${c}`}>
            {c}
          </span>
        ))}
        {s.material_consumed === true && <span className="lib-tag">Material consumido</span>}
      </div>

      {casting.length > 0 && <Tiles keys={casting} stats={s} label={label} />}

      {!isBlank(s.material_description) && (
        <p className="lib-sheet-text">
          <span className="lib-sheet-row-name">Material: </span>
          {formatStat(s.material_description)}
          {!isBlank(s.material_cost) && ` (${formatStat(s.material_cost)} po)`}
        </p>
      )}

      {(mechanics.length > 0 || s.half_on_save === true) && (
        <div className="lib-sheet-group">
          <h4 className="sheet-group-title">Efeito</h4>
          <Tiles keys={[...mechanics, ...(s.half_on_save === true ? ['half_on_save'] : [])]} stats={{ ...s, half_on_save: 'Metade no sucesso' }} label={(k) => (k === 'half_on_save' ? 'Teste' : label(k))} />
        </div>
      )}

      {!isBlank(s.higher_levels) && (
        <div className="lib-sheet-group">
          <h4 className="lib-sheet-label">Em níveis superiores</h4>
          <p className="lib-sheet-text">{formatStat(s.higher_levels)}</p>
        </div>
      )}

      {classes.length > 0 && (
        <div className="lib-sheet-group">
          <h4 className="lib-sheet-label">Classes</h4>
          <div className="lib-sheet-tags">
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
        <div className="lib-sheet-group">
          <h4 className="sheet-group-title">Atributos</h4>
          <SheetStats stats={s} fields={fields} skip={LAID_OUT} />
        </div>
      )}
    </>
  )
}

export function SpellSheet({ spell, onClose }: { spell: LibrarySpell; onClose: () => void }) {
  const { data: systems } = useRpgSystems()

  return (
    <SheetFrame
      title={spell.name}
      onClose={onClose}
      tags={spell.tags}
      portrait={
        <Portrait image={spell.thumbnailUrl} alt="">
          <IconSpell />
        </Portrait>
      }
    >
      <Narrative blocks={[['Descrição', spell.description]]} />
      <Mechanics adaptations={spell.systemAdaptations} systems={systems}>
        {(a) => <SpellAdaptation adaptation={a} fields={schemaFor(a, systems, 'spellSchema')} />}
      </Mechanics>
    </SheetFrame>
  )
}
