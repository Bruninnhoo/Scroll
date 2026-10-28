import type { ReactNode } from 'react'
import { IconClose } from '../Icons'

/** Cabeçalho comum das gavetas do tabuleiro: ícone, título, contagem e fechar. */
export function DrawerHead({ icon, title, count, onClose }: { icon: ReactNode; title: string; count?: ReactNode; onClose: () => void }) {
  return (
    <div className="board-drawer-head">
      <h2>
        {icon}
        {title}
        {count != null && <span className="board-drawer-count">{count}</span>}
      </h2>
      <button type="button" className="board-icon-btn" onClick={onClose} title="Fechar" aria-label="Fechar painel">
        <IconClose />
      </button>
    </div>
  )
}
