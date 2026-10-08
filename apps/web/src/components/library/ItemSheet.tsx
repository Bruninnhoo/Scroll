import type { ItemCategory } from '@scrollforge/shared'
import type { LibraryItem } from '../../api/types'
import { useRpgSystems } from '../../hooks/useRpgSystems'
import { adaptationName, Narrative, schemaFor, SheetFrame, SheetStats } from './CreatureSheet'

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  weapon: 'Arma',
  armor: 'Armadura',
  potion: 'Poção',
  scroll: 'Pergaminho',
  wondrous: 'Item Maravilhoso',
  consumable: 'Consumível',
  misc: 'Outro',
}

const CATEGORY_ICONS: Record<ItemCategory, string> = {
  weapon: '⚔',
  armor: '🛡',
  potion: '⚗',
  scroll: '📜',
  wondrous: '✦',
  consumable: '◈',
  misc: '◆',
}

export function ItemSheet({ item, onClose }: { item: LibraryItem; onClose: () => void }) {
  const { data: systems } = useRpgSystems()
  const names = item.systemAdaptations.map((a) => adaptationName(a, systems)).filter(Boolean)

  return (
    <SheetFrame
      title={item.name}
      onClose={onClose}
      tags={item.tags}
      token={
        <div className="creature-sheet-token" style={{ borderColor: 'var(--gold-dim)' }}>
          {item.thumbnailUrl ? (
            <img src={item.thumbnailUrl} alt={item.name} className="creature-sheet-token-img" />
          ) : (
            <span className="creature-sheet-token-placeholder">{item.category ? CATEGORY_ICONS[item.category] : '◆'}</span>
          )}
        </div>
      }
      meta={
        <>
          <span className="creature-sheet-size-label">
            Categoria: <strong>{item.category ? CATEGORY_LABELS[item.category] : 'Item'}</strong>
          </span>
          {names.map((n) => (
            <span key={n} className="item-sheet-badge">
              {n}
            </span>
          ))}
          {item.starterItem && <span className="item-sheet-badge">Item Inicial</span>}
        </>
      }
    >
      <Narrative blocks={[['Descrição', item.description]]} />
      {item.systemAdaptations.length > 0 && (
        <section className="creature-sheet-mechanics">
          <div className="creature-sheet-mechanics-header">
            <span className="creature-sheet-mechanics-title">Mecânicas</span>
          </div>
          {item.systemAdaptations.map((a) => (
            <div key={a.id} className="creature-sheet-adaptation">
              {adaptationName(a, systems) && (
                <div className="creature-sheet-system-name">{adaptationName(a, systems)}</div>
              )}
              <SheetStats stats={a.stats} fields={schemaFor(a, systems, 'itemSchema')} item />
            </div>
          ))}
        </section>
      )}
    </SheetFrame>
  )
}
