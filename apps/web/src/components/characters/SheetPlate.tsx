import type { ReactNode } from 'react'

/**
 * Prancha da ficha: uma tela só (lateral de identidade + atributos, combate e textos).
 * Detalhe e formulário usam a mesma composição; só o conteúdo dos slots muda.
 */
export function SheetPlate({
  side,
  tray,
  groups,
  texts,
  className = '',
}: {
  className?: string
  side: ReactNode
  tray?: ReactNode
  groups: { title: string; cols: 6 | 4; tiles: ReactNode; className?: string }[]
  texts: ReactNode
}) {
  return (
    <section className={`sheet-plate ${className}`}>
      <aside className="sheet-side">{side}</aside>
      <div className="sheet-main">
        {tray}
        {groups.map((g) => (
          <div key={g.title} className="sheet-group">
            <h2 className="sheet-group-title">{g.title}</h2>
            <div className={`sheet-tiles sheet-tiles-${g.cols}${g.className ? ` ${g.className}` : ''}`}>{g.tiles}</div>
          </div>
        ))}
        <div className="sheet-texts">{texts}</div>
      </div>
    </section>
  )
}

export function SheetTile({
  label,
  error,
  pop,
  onPopEnd,
  children,
}: {
  label: string
  error?: string
  /** anima o tile ao receber um valor da bandeja */
  pop?: boolean
  onPopEnd?: () => void
  children: ReactNode
}) {
  return (
    <div className={`sheet-tile${error ? ' is-error' : ''}${pop ? ' is-pop' : ''}`} onAnimationEnd={onPopEnd}>
      {children}
      <span className={`sheet-tile-label${error ? ' is-error' : ''}`}>{error ?? label}</span>
    </div>
  )
}

export function SheetText({ title, empty, children }: { title: string; empty?: boolean; children: ReactNode }) {
  return (
    <section className="sheet-text">
      <h2 className="sheet-text-title">{title}</h2>
      {empty ? <p className="sheet-text-body is-empty">{children}</p> : children}
    </section>
  )
}
