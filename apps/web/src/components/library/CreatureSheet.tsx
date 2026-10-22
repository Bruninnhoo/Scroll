import type { SchemaField } from '@scrollforge/shared'
import type { LibraryCreature, RpgSystem, SystemAdaptation } from '../../api/types'
import { useRpgSystems } from '../../hooks/useRpgSystems'
import { initials } from '../characters/initials'
import { IconClose } from '../Icons'
import { Modal } from '../Modal'

const ACTION_TYPES: Record<string, { label: string; cls: string }> = {
  attack: { label: 'Ataque', cls: 'lib-tag--accent' },
  ability: { label: 'Habilidade', cls: '' },
  reaction: { label: 'Reação', cls: 'lib-tag--teal' },
  legendary: { label: 'Lendário', cls: 'lib-tag--primary' },
}

// Chaves internas das adaptações seguem C6 (camelCase); doc 02 §4: `dropChance`.
const DEFENSE_LABELS: [string, string][] = [
  ['immunities', 'Imunidades a Dano'],
  ['resistances', 'Resistências'],
  ['vulnerabilities', 'Vulnerabilidades'],
  ['conditionImmunities', 'Imunidades a Condições'],
]

const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')
const strList = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : [])

export const isBlank = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)

export function formatStat(v: unknown) {
  if (v === true || v === 'true') return 'Sim'
  if (v === false || v === 'false') return 'Não'
  if (Array.isArray(v)) return v.map(String).join(', ')
  return typeof v === 'object' ? JSON.stringify(v) : String(v)
}

/** Nome do sistema da adaptação; a cópia gravada pode faltar, então cai no catálogo. */
export const adaptationName = (a: SystemAdaptation, systems: RpgSystem[] | undefined) =>
  a.systemName ?? systems?.find((s) => s.id === a.systemId)?.name ?? null

/** Fields do schema do sistema da adaptação (doc 05 §1.3: rótulos vêm do catálogo cacheado). */
export function schemaFor(
  a: SystemAdaptation,
  systems: RpgSystem[] | undefined,
  key: 'creatureSchema' | 'itemSchema' | 'spellSchema',
): SchemaField[] {
  return systems?.find((s) => s.id === a.systemId)?.[key] ?? []
}

/** Tiles de `stats` com rótulos do schema, na mesma linguagem dos tiles da ficha de personagem. */
export function SheetStats({
  stats,
  fields,
  skip = [],
}: {
  stats: Record<string, unknown>
  fields: SchemaField[]
  skip?: string[]
}) {
  // jsonb não preserva a ordem das chaves: segue a ordem do schema, e o resto no fim.
  const pos = (k: string) => {
    const i = fields.findIndex((f) => f.key === k)
    return i < 0 ? fields.length : i
  }
  const entries = Object.entries(stats)
    .filter(([k, v]) => !isBlank(v) && !skip.includes(k))
    .sort(([a], [b]) => pos(a) - pos(b))
  if (!entries.length) return null
  return (
    <div className="sheet-tiles sheet-tiles-auto">
      {entries.map(([key, value]) => {
        const text = formatStat(value)
        const numeric = /^-?\d+([.,]\d+)?$/.test(text)
        return (
          <div key={key} className="sheet-tile">
            <span className={`sheet-tile-value is-small${numeric ? '' : ' is-text'}`}>{text}</span>
            <span className="sheet-tile-label">{fields.find((f) => f.key === key)?.label ?? key.replace(/_/g, ' ')}</span>
          </div>
        )
      })}
    </div>
  )
}

/** Moldura comum das três fichas da biblioteca: overlay, fechar, cabeçalho com retrato e chips. */
export function SheetFrame({
  title,
  onClose,
  portrait,
  meta,
  tags,
  children,
}: {
  title: string
  onClose: () => void
  portrait: React.ReactNode
  meta?: React.ReactNode
  tags: string[]
  children: React.ReactNode
}) {
  return (
    <Modal onClose={onClose} className="lib-sheet-overlay" labelledBy="lib-sheet-title">
      <article className="lib-sheet">
        <button type="button" className="lib-sheet-close" onClick={onClose} aria-label="Fechar ficha">
          <IconClose />
        </button>
        <header className="lib-sheet-head">
          {portrait}
          <div className="lib-sheet-head-info">
            <h2 id="lib-sheet-title" className="lib-sheet-name">
              {title}
            </h2>
            {meta && <div className="lib-sheet-meta">{meta}</div>}
            {tags.length > 0 && (
              <div className="lib-sheet-tags">
                {tags.map((t) => (
                  <span key={t} className="lib-tag">
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>
        </header>
        {children}
      </article>
    </Modal>
  )
}

export function Portrait({ borderColor, image, alt, children }: { borderColor?: string | null; image?: string | null; alt: string; children?: React.ReactNode }) {
  return (
    <div className="lib-sheet-portrait" style={borderColor ? { borderColor } : undefined}>
      {image ? <img src={image} alt={alt} /> : children}
    </div>
  )
}

export function Narrative({ blocks }: { blocks: [string, string | null][] }) {
  const present = blocks.filter(([, text]) => text?.trim())
  if (!present.length) return null
  return (
    <section className="lib-sheet-section lib-sheet-narrative">
      {present.map(([title, text]) => (
        <div key={title}>
          <h3 className="lib-sheet-label">{title}</h3>
          <p className="lib-sheet-text">{text}</p>
        </div>
      ))}
    </section>
  )
}

/** Bloco "Mecânicas": uma faixa por adaptação de sistema, com o nome do sistema como título. */
export function Mechanics({ adaptations, systems, children }: { adaptations: SystemAdaptation[]; systems: RpgSystem[] | undefined; children: (a: SystemAdaptation, name: string | null) => React.ReactNode }) {
  if (!adaptations.length) return null
  return (
    <>
      {adaptations.map((a) => (
        <section key={a.id} className="lib-sheet-section lib-sheet-adaptation">
          <h3 className="lib-sheet-system">{adaptationName(a, systems) ?? 'Mecânicas'}</h3>
          {children(a, adaptationName(a, systems))}
        </section>
      ))}
    </>
  )
}

function Adaptation({ adaptation, systems }: { adaptation: SystemAdaptation; systems: RpgSystem[] | undefined }) {
  const { actions, specialAbilities, defenses, lootTable } = adaptation
  const defenseGroups = DEFENSE_LABELS.map(([k, label]) => [label, strList(defenses[k])] as const).filter(
    ([, items]) => items.length,
  )

  return (
    <>
      <SheetStats stats={adaptation.stats} fields={schemaFor(adaptation, systems, 'creatureSchema')} />

      {actions.length > 0 && (
        <div className="lib-sheet-group">
          <h4 className="sheet-group-title">Ações</h4>
          <ul className="lib-sheet-rows">
            {actions.map((a, i) => {
              const type = ACTION_TYPES[str(a.type)]
              return (
                <li key={i} className="lib-sheet-row">
                  <div className="lib-sheet-row-head">
                    <span className="lib-sheet-row-name">{str(a.name)}</span>
                    {str(a.type) && <span className={`lib-tag ${type?.cls ?? ''}`}>{type?.label ?? str(a.type)}</span>}
                    {str(a.recharge) && <span className="lib-sheet-row-note">Recarga {str(a.recharge)}</span>}
                    {(str(a.damage) || str(a.damageType)) && (
                      <span className="lib-sheet-row-damage">
                        {str(a.damage)}
                        {str(a.damageType) && <span className="lib-sheet-row-note"> {str(a.damageType)}</span>}
                      </span>
                    )}
                  </div>
                  {str(a.description) && <p className="lib-sheet-row-desc">{str(a.description)}</p>}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {specialAbilities.length > 0 && (
        <div className="lib-sheet-group">
          <h4 className="sheet-group-title">Habilidades especiais</h4>
          <ul className="lib-sheet-rows">
            {specialAbilities.map((ab, i) => (
              <li key={i} className="lib-sheet-row">
                <p className="lib-sheet-row-desc">
                  <span className="lib-sheet-row-name">{str(ab.name)}.</span> {str(ab.description)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {defenseGroups.length > 0 && (
        <div className="lib-sheet-group">
          <h4 className="sheet-group-title">Defesas</h4>
          <dl className="lib-sheet-defenses">
            {defenseGroups.map(([label, items]) => (
              <div key={label} className="lib-sheet-defense">
                <dt className="lib-sheet-label">{label}</dt>
                <dd className="lib-sheet-tags">
                  {items.map((it, i) => (
                    <span key={i} className="lib-tag">
                      {it}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {lootTable.length > 0 && (
        <div className="lib-sheet-group">
          <h4 className="sheet-group-title">Loot</h4>
          <ul className="lib-sheet-rows">
            {lootTable.map((entry, i) => (
              <li key={i} className="lib-sheet-row lib-sheet-row-split">
                <span className="lib-sheet-row-name">{str(entry.name)}</span>
                {str(entry.dropChance) && <span className="lib-sheet-row-chance">{str(entry.dropChance)}%</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}

/** Ficha de criatura em modal; mostra todas as adaptações de sistema (RF-B03). */
export function CreatureSheet({ creature, onClose }: { creature: LibraryCreature; onClose: () => void }) {
  const { data: systems } = useRpgSystems()
  const hero = creature.token.imageUrl ?? creature.token.thumbnailUrl ?? creature.thumbnailUrl

  return (
    <SheetFrame
      title={creature.name}
      onClose={onClose}
      tags={creature.tags}
      portrait={
        <Portrait borderColor={creature.token.borderColor} image={hero} alt="">
          {initials(creature.name)}
        </Portrait>
      }
      meta={
        <>
          <span className="lib-tag">{creature.size > 1 ? `${creature.size}×${creature.size} casas` : '1×1 casa'}</span>
          {creature.systemAdaptations.map((a) => adaptationName(a, systems)).filter(Boolean).map((n) => (
            <span key={n} className="lib-tag lib-tag--system">
              {n}
            </span>
          ))}
        </>
      }
    >
      <Narrative
        blocks={[
          ['Descrição', creature.description],
          ['Lore', creature.lore],
          ['Descrição Visual', creature.visualDescription],
          ['Personalidade', creature.personality],
        ]}
      />
      <Mechanics adaptations={creature.systemAdaptations} systems={systems}>
        {(a) => <Adaptation adaptation={a} systems={systems} />}
      </Mechanics>
    </SheetFrame>
  )
}
