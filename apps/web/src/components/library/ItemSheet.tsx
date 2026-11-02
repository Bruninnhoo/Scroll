import type { ItemCategory } from '@scrollforge/shared'
import type { LibraryItem } from '../../api/types'
import { useRpgSystems } from '../../hooks/useRpgSystems'
import { IconSword } from '../Icons'
import { Mechanics, Narrative, Portrait, schemaFor, SheetFrame, SheetStats } from './CreatureSheet'

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  weapon: 'Arma',
  armor: 'Armadura',
  potion: 'Poção',
  scroll: 'Pergaminho',
  wondrous: 'Item Maravilhoso',
  consumable: 'Consumível',
  misc: 'Outro',
}

export function ItemSheet({ item, onClose }: { item: LibraryItem; onClose: () => void }) {
  const { data: systems } = useRpgSystems()

  return (
    <SheetFrame
      title={item.name}
      onClose={onClose}
      tags={item.tags}
      portrait={
        <Portrait image={item.thumbnailUrl} alt="">
          <IconSword />
        </Portrait>
      }
      meta={
        <>
          <span className="lib-tag">{item.category ? CATEGORY_LABELS[item.category] : 'Item'}</span>
          {item.starterItem && <span className="lib-tag lib-tag--accent">Item inicial</span>}
        </>
      }
    >
      <Narrative blocks={[['Descrição', item.description]]} />
      <Mechanics adaptations={item.systemAdaptations} systems={systems}>
        {(a) => <SheetStats stats={a.stats} fields={schemaFor(a, systems, 'itemSchema')} />}
      </Mechanics>
    </SheetFrame>
  )
}
