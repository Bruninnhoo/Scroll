import type { SchemaField } from '@scrollforge/shared'
import type { LibraryCreature, RpgSystem, SystemAdaptation } from '../../api/types'
import { useRpgSystems } from '../../hooks/useRpgSystems'
import { Modal } from '../Modal'

const ACTION_TYPE_LABELS: Record<string, string> = {
  attack: 'Ataque',
  ability: 'Habilidade',
  reaction: 'Reação',
  legendary: 'Lendário',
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

/** Grade de `stats` com rótulos do schema (antes duplicada em CreatureSheet/ItemSheet — doc 05 §3). */
export function SheetStats({
  stats,
  fields,
  skip = [],
  item = false,
}: {
  stats: Record<string, unknown>
  fields: SchemaField[]
  skip?: string[]
  /** acrescenta as classes `item-sheet-*` do CSS legado */
  item?: boolean
}) {
  const entries = Object.entries(stats).filter(([k, v]) => !isBlank(v) && !skip.includes(k))
  if (!entries.length) return null
  const extra = (cls: string) => (item ? ` item-sheet-${cls}` : '')
  return (
    <div className={item ? 'item-sheet-stats-grid' : 'creature-sheet-stats-grid'}>
      {entries.map(([key, value]) => (
        <div key={key} className={`creature-sheet-stat-box${extra('stat-box')}`}>
          <span className={`creature-sheet-stat-key${extra('stat-key')}`}>
            {fields.find((f) => f.key === key)?.label ?? key}
          </span>
          <span className={`creature-sheet-stat-value${extra('stat-value')}`}>{formatStat(value)}</span>
        </div>
      ))}
    </div>
  )
}

export function SectionDivider({ label }: { label: string }) {
  return (
    <div className="creature-sheet-divider">
      <span className="creature-sheet-divider-label">{label}</span>
    </div>
  )
}

/** Moldura comum das três fichas: overlay, botão fechar, cabeçalho e ornamento. */
export function SheetFrame({
  title,
  onClose,
  token,
  meta,
  tags,
  cardClass = '',
  children,
}: {
  title: string
  onClose: () => void
  token: React.ReactNode
  meta?: React.ReactNode
  tags: string[]
  cardClass?: string
  children: React.ReactNode
}) {
  return (
    <Modal onClose={onClose} className="creature-sheet-overlay">
      <div className={`creature-sheet-card ${cardClass}`} aria-label={`Ficha de ${title}`}>
        <button className="creature-sheet-close" onClick={onClose} aria-label="Fechar ficha">
          ×
        </button>
        <header className="creature-sheet-header">
          {token}
          <div className="creature-sheet-header-info">
            <h2 className="creature-sheet-name">{title}</h2>
            {meta && <div className="creature-sheet-header-meta">{meta}</div>}
            {tags.length > 0 && (
              <div className="creature-sheet-tags">
                {tags.map((t) => (
                  <span key={t} className="lib-tag">
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>
        </header>
        <div className="creature-sheet-ornament" />
        {children}
      </div>
    </Modal>
  )
}

export function Narrative({ blocks }: { blocks: [string, string | null][] }) {
  const present = blocks.filter(([, text]) => text?.trim())
  if (!present.length) return null
  return (
    <section className="creature-sheet-narrative">
      {present.map(([title, text]) => (
        <div key={title} className="creature-sheet-narrative-block">
          <h3 className="creature-sheet-narrative-title">{title}</h3>
          <p className="creature-sheet-narrative-text">{text}</p>
        </div>
      ))}
    </section>
  )
}

function Adaptation({ adaptation, systems }: { adaptation: SystemAdaptation; systems: RpgSystem[] | undefined }) {
  const { actions, specialAbilities, defenses, lootTable } = adaptation
  const name = adaptationName(adaptation, systems)
  const defenseGroups = DEFENSE_LABELS.map(([k, label]) => [label, strList(defenses[k])] as const).filter(
    ([, items]) => items.length,
  )

  return (
    <div className="creature-sheet-adaptation">
      {name && <div className="creature-sheet-system-name">{name}</div>}
      <SheetStats stats={adaptation.stats} fields={schemaFor(adaptation, systems, 'creatureSchema')} />

      {actions.length > 0 && (
        <div className="creature-sheet-block">
          <SectionDivider label="Ações" />
          <div className="creature-sheet-actions-list">
            {actions.map((a, i) => (
              <div key={i} className="creature-sheet-action-card">
                <div className="creature-sheet-action-header">
                  <span className="creature-sheet-action-name">{str(a.name)}</span>
                  <div className="creature-sheet-action-badges">
                    {str(a.type) && (
                      <span className={`creature-sheet-action-badge creature-sheet-action-badge--${str(a.type)}`}>
                        {ACTION_TYPE_LABELS[str(a.type)] ?? str(a.type)}
                      </span>
                    )}
                    {str(a.recharge) && <span className="creature-sheet-recharge">Recarga {str(a.recharge)}</span>}
                  </div>
                </div>
                {(str(a.damage) || str(a.damageType)) && (
                  <div className="creature-sheet-action-damage">
                    {str(a.damage) && <span>{str(a.damage)}</span>}
                    {str(a.damageType) && <span className="creature-sheet-damage-type">{str(a.damageType)}</span>}
                  </div>
                )}
                {str(a.description) && <p className="creature-sheet-action-desc">{str(a.description)}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {specialAbilities.length > 0 && (
        <div className="creature-sheet-block">
          <SectionDivider label="Habilidades Especiais" />
          <div className="creature-sheet-abilities-list">
            {specialAbilities.map((ab, i) => (
              <div key={i} className="creature-sheet-ability-item">
                <span className="creature-sheet-ability-name">{str(ab.name)}.</span>{' '}
                {str(ab.description) && <span className="creature-sheet-ability-desc">{str(ab.description)}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {defenseGroups.length > 0 && (
        <div className="creature-sheet-block">
          <SectionDivider label="Defesas" />
          <div className="creature-sheet-defenses">
            {defenseGroups.map(([label, items]) => (
              <div key={label} className="creature-sheet-defense-group">
                <span className="creature-sheet-defense-label">{label}</span>
                <div className="creature-sheet-defense-pills">
                  {items.map((it, i) => (
                    <span key={i} className="creature-sheet-defense-pill">
                      {it}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {lootTable.length > 0 && (
        <div className="creature-sheet-block">
          <SectionDivider label="Loot" />
          <div className="creature-sheet-loot-list">
            {lootTable.map((entry, i) => (
              <div key={i} className="creature-sheet-loot-item">
                <span className="creature-sheet-loot-name">{str(entry.name)}</span>
                {str(entry.dropChance) && <span className="creature-sheet-loot-chance">{str(entry.dropChance)}%</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/** Ficha de criatura em modal; mostra todas as adaptações de sistema (RF-B03). */
export function CreatureSheet({ creature, onClose }: { creature: LibraryCreature; onClose: () => void }) {
  const { data: systems } = useRpgSystems()
  const hero = creature.token.imageUrl ?? creature.token.thumbnailUrl ?? creature.thumbnailUrl
  const names = creature.systemAdaptations.map((a) => adaptationName(a, systems)).filter(Boolean)

  return (
    <SheetFrame
      title={creature.name}
      onClose={onClose}
      tags={creature.tags}
      token={
        <div className="creature-sheet-token" style={{ borderColor: creature.token.borderColor ?? 'var(--gold-dim)' }}>
          {hero ? (
            <img src={hero} alt={creature.name} className="creature-sheet-token-img" />
          ) : (
            <span className="creature-sheet-token-placeholder">☠</span>
          )}
        </div>
      }
      meta={
        <>
          <span className="creature-sheet-size-label">
            Tamanho: <strong>{creature.size > 1 ? `${creature.size}×${creature.size} casas` : '1×1 casa'}</strong>
          </span>
          {names.map((n) => (
            <span key={n} className="creature-sheet-system-badge">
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
      {creature.systemAdaptations.length > 0 && (
        <section className="creature-sheet-mechanics">
          <div className="creature-sheet-mechanics-header">
            <span className="creature-sheet-mechanics-title">Mecânicas</span>
          </div>
          {creature.systemAdaptations.map((a) => (
            <Adaptation key={a.id} adaptation={a} systems={systems} />
          ))}
        </section>
      )}
    </SheetFrame>
  )
}
