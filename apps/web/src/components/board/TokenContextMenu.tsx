import type { Token } from '@scrollforge/shared'
import { useEffect, useRef } from 'react'
import { IconTrash } from '../Icons'

/** RF-T06: menu do Mestre sobre um token. Fecha ao sair com o mouse, clicar fora ou Esc. */
export function TokenContextMenu({
  token,
  x,
  y,
  onRemove,
  onClose,
}: {
  token: Token
  x: number
  y: number
  onRemove: () => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <div ref={ref} className="board-menu" role="menu" style={{ left: x, top: y }} onMouseLeave={onClose}>
      <div className="board-menu-label">{token.name}</div>
      {token.type === 'creature' ? (
        <button type="button" role="menuitem" className="board-menu-item board-menu-item--danger" onClick={onRemove}>
          <IconTrash />
          Remover da mesa
        </button>
      ) : (
        <p className="board-menu-hint">Fichas saem da mesa pelo painel Fichas dos jogadores.</p>
      )}
    </div>
  )
}
