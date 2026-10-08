import type { Token } from '@scrollforge/shared'
import { useEffect, useRef } from 'react'

/** RF-T06: menu do Mestre sobre um token. Fecha ao sair com o mouse ou clicar fora. */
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
    window.addEventListener('mousedown', onDown)
    return () => window.removeEventListener('mousedown', onDown)
  }, [onClose])

  return (
    <div ref={ref} className="board-token-context-menu" style={{ left: x, top: y }} onMouseLeave={onClose}>
      <div className="board-token-context-label">{token.name}</div>
      {token.type === 'creature' && (
        <button className="board-token-context-item board-token-context-item--danger" onClick={onRemove}>
          ✕ Remover token
        </button>
      )}
    </div>
  )
}
