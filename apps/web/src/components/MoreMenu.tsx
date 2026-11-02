import { useEffect, useRef, type ReactNode } from 'react'
import { IconMore } from './Icons'

/**
 * Ações secundárias e destrutivas atrás de "⋯", longe da ação principal da tela.
 * <details> nativo: teclado e leitor de tela sem código extra; fecha ao clicar fora ou num item.
 */
export function MoreMenu({ label = 'Mais ações', children }: { label?: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  return (
    <details ref={ref} className="more-menu">
      <summary className="btn btn-ghost btn-sm more-menu-btn" aria-label={label} title={label}>
        <IconMore />
      </summary>
      <div className="more-menu-list" onClick={() => ref.current && (ref.current.open = false)}>
        {children}
      </div>
    </details>
  )
}
