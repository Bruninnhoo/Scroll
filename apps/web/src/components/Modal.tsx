import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * Chrome comum de modal (doc 05 §3): portal, Escape, trava o scroll e fecha no backdrop.
 * `className` é a classe do backdrop de cada modal (o CSS do legado tem uma por modal).
 */
export function Modal({
  onClose,
  className = 'modal-overlay',
  labelledBy,
  children,
}: {
  onClose: () => void
  className?: string
  labelledBy?: string
  children: ReactNode
}) {
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    const previous = document.body.style.overflow
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [])

  return createPortal(
    <div
      className={className}
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      {children}
    </div>,
    document.body,
  )
}
