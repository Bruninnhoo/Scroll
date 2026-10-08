import type { BoardState, Token } from '@scrollforge/shared'
import { useEffect, useRef, useState } from 'react'

const MIN_SCALE = 0.15
const MAX_SCALE = 5
const MOVE_THROTTLE_MS = 40

export type TokenInfo = { name: string; border: string; hp?: number | null; maxHp?: number | null }
type Drag = { tokenId: string; startX: number; startY: number; origX: number; origY: number; cell: number }
type Tooltip = TokenInfo & { x: number; y: number }

/** RF-T01/T02: pan (arrastar), zoom (roda) e arraste de tokens em células. */
export function BoardCanvas({
  state,
  mapUrl,
  imageUrl,
  describe,
  canDrag,
  onMove,
  onTokenMenu,
  emptyHint,
}: {
  state: BoardState
  mapUrl: string | null
  imageUrl: (key: string | null | undefined) => string | null
  describe: (token: Token) => TokenInfo
  canDrag: (token: Token) => boolean
  onMove: (tokenId: string, x: number, y: number, final: boolean) => void
  onTokenMenu?: (token: Token, x: number, y: number) => void
  emptyHint: boolean
}) {
  const canvasRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<HTMLDivElement>(null)
  // Pan/zoom manipulam o DOM direto para não re-renderizar a cada frame.
  const viewRef = useRef({ x: 0, y: 0, scale: 1 })
  const panRef = useRef<{ x: number; y: number } | null>(null)
  const dragRef = useRef<Drag | null>(null)
  const lastEmitRef = useRef(0)
  const [dragPos, setDragPos] = useState<{ tokenId: string; px: number; py: number } | null>(null)
  const [tooltip, setTooltip] = useState<Tooltip | null>(null)
  const cell = state.grid.cellSizePx

  const applyTransform = () => {
    const { x, y, scale } = viewRef.current
    if (mapRef.current) mapRef.current.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
  }

  // O container do mapa é recriado quando o mapa aparece: reaplica o pan/zoom corrente.
  useEffect(applyTransform, [mapUrl])

  // `wheel` precisa de { passive: false } para o preventDefault funcionar.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      const prev = viewRef.current
      const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, prev.scale * (e.deltaY < 0 ? 1.1 : 0.9)))
      viewRef.current = {
        scale,
        x: mx - ((mx - prev.x) / prev.scale) * scale,
        y: my - ((my - prev.y) / prev.scale) * scale,
      }
      applyTransform()
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [])

  const cellOf = (d: Drag, px: number, py: number) => ({
    x: Math.max(0, Math.round(px / d.cell)),
    y: Math.max(0, Math.round(py / d.cell)),
  })

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return
    panRef.current = { x: e.clientX, y: e.clientY }
    if (canvasRef.current) canvasRef.current.style.cursor = 'grabbing'
    e.preventDefault()
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    const pan = panRef.current
    if (pan) {
      viewRef.current = {
        ...viewRef.current,
        x: viewRef.current.x + e.clientX - pan.x,
        y: viewRef.current.y + e.clientY - pan.y,
      }
      panRef.current = { x: e.clientX, y: e.clientY }
      applyTransform()
    }
    const d = dragRef.current
    if (!d) return
    const { scale } = viewRef.current
    const px = d.origX * d.cell + (e.clientX - d.startX) / scale
    const py = d.origY * d.cell + (e.clientY - d.startY) / scale
    setDragPos({ tokenId: d.tokenId, px, py })
    const now = Date.now()
    if (now - lastEmitRef.current >= MOVE_THROTTLE_MS) {
      lastEmitRef.current = now
      const pos = cellOf(d, px, py)
      onMove(d.tokenId, pos.x, pos.y, false)
    }
  }

  const handleMouseUp = (e: React.MouseEvent) => {
    if (panRef.current) {
      panRef.current = null
      if (canvasRef.current) canvasRef.current.style.cursor = 'grab'
    }
    const d = dragRef.current
    if (!d) return
    dragRef.current = null
    const { scale } = viewRef.current
    const pos = cellOf(d, d.origX * d.cell + (e.clientX - d.startX) / scale, d.origY * d.cell + (e.clientY - d.startY) / scale)
    onMove(d.tokenId, pos.x, pos.y, true) // posição final sempre vai, fora do throttle
    setDragPos(null)
  }

  const handleTokenMouseDown = (e: React.MouseEvent, token: Token) => {
    if (e.button !== 0 || !canDrag(token)) return
    e.preventDefault()
    e.stopPropagation() // não inicia o pan
    dragRef.current = { tokenId: token.id, startX: e.clientX, startY: e.clientY, origX: token.x, origY: token.y, cell }
    setTooltip(null)
    setDragPos({ tokenId: token.id, px: token.x * cell, py: token.y * cell })
  }

  return (
    <div
      ref={canvasRef}
      className="board-canvas-area"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {tooltip && (
        <div className="board-token-tooltip" style={{ left: tooltip.x + 16, top: tooltip.y - 10 }}>
          <div className="board-tooltip-body">
            <div className="board-tooltip-name">{tooltip.name}</div>
            {tooltip.hp != null && (
              <div className="board-tooltip-hp">
                ❤️ {tooltip.hp}
                {tooltip.maxHp != null ? `/${tooltip.maxHp}` : ''} PV
              </div>
            )}
          </div>
        </div>
      )}

      {mapUrl ? (
        <div ref={mapRef} className="board-map-container">
          <img src={mapUrl} alt="Mapa" className="board-map-img" draggable={false} />
          {state.grid.visible && state.grid.type !== 'none' && (
            <div className="board-grid-overlay" style={{ backgroundSize: `${cell}px ${cell}px` }} />
          )}
          {state.tokens.map((token) => {
            const dragging = dragPos?.tokenId === token.id
            const thumb = imageUrl(token.imageKey)
            const info = describe(token)
            const size = token.sizeCells * cell
            const draggable = canDrag(token)
            return (
              <div
                key={token.id}
                className={`board-token${dragging ? ' dragging' : ''}`}
                style={{
                  left: dragging ? dragPos.px : token.x * cell,
                  top: dragging ? dragPos.py : token.y * cell,
                  width: size,
                  height: size,
                  borderColor: info.border,
                  cursor: draggable ? (dragging ? 'grabbing' : 'grab') : 'default',
                  backgroundImage: thumb ? `url(${thumb})` : 'none',
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
                title={token.name}
                onMouseDown={(e) => handleTokenMouseDown(e, token)}
                onContextMenu={(e) => {
                  if (!onTokenMenu) return
                  e.preventDefault()
                  e.stopPropagation()
                  onTokenMenu(token, e.clientX, e.clientY)
                }}
                onMouseEnter={(e) => !dragRef.current && setTooltip({ ...info, x: e.clientX, y: e.clientY })}
                onMouseLeave={() => setTooltip(null)}
              >
                {!thumb && token.name[0]?.toUpperCase()}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="board-empty-map">
          <div className="board-empty-rune">ᛗ</div>
          <p>Nenhum mapa carregado</p>
          {emptyHint && <p className="board-empty-hint">Escolha um mapa na Bancada →</p>}
        </div>
      )}
    </div>
  )
}
