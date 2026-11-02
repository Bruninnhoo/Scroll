import { useCallback, useEffect, useRef, useState } from 'react'
import type { LibraryMap } from '../../api/types'
import { Modal } from '../Modal'

type View = { zoom: number; x: number; y: number }
const clampZoom = (z: number) => Math.min(Math.max(z, 0.05), 8)

/** Visualizador de mapa em tela cheia: zoom na roda (ancorado no cursor), arrastar e grade quadrada/hex. */
export function MapViewerModal({ map, onClose }: { map: LibraryMap; onClose: () => void }) {
  const [view, setView] = useState<View>({ zoom: 1, x: 0, y: 0 })
  const [loaded, setLoaded] = useState(false)
  const [drag, setDrag] = useState<{ sx: number; sy: number; px: number; py: number } | null>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const fitToScreen = useCallback(() => {
    const area = areaRef.current
    const img = imgRef.current
    if (!area || !img?.naturalWidth) return
    const zoom = Math.min((area.clientWidth - 32) / img.naturalWidth, (area.clientHeight - 32) / img.naturalHeight, 1)
    setView({
      zoom,
      x: (area.clientWidth - img.naturalWidth * zoom) / 2,
      y: (area.clientHeight - img.naturalHeight * zoom) / 2,
    })
  }, [])

  // Grade hex desenhada em canvas no tamanho natural da imagem (escala junto com ela).
  useEffect(() => {
    const canvas = canvasRef.current
    const img = imgRef.current
    if (map.gridType !== 'hex' || !loaded || !canvas || !img) return
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.strokeStyle = 'rgba(255, 240, 220, 0.6)'
    ctx.lineWidth = 2
    const r = map.gridCellSizePx / 2
    const w = r * 2
    const h = Math.sqrt(3) * r
    for (let row = -1; row * h < canvas.height + h; row++) {
      for (let col = -1; col * (w * 0.75) < canvas.width + w; col++) {
        const cx = col * w * 0.75 + r
        const cy = row * h + (col % 2 === 0 ? 0 : h / 2) + h / 2
        ctx.beginPath()
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 180) * (60 * i)
          ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a))
        }
        ctx.closePath()
        ctx.stroke()
      }
    }
  }, [map.gridType, map.gridCellSizePx, loaded])

  // `wheel` passivo do React não permite preventDefault; listener nativo.
  useEffect(() => {
    const area = areaRef.current
    if (!area) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = area.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      setView((v) => {
        const zoom = clampZoom(v.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15))
        return { zoom, x: mx - ((mx - v.x) / v.zoom) * zoom, y: my - ((my - v.y) / v.zoom) * zoom }
      })
    }
    area.addEventListener('wheel', onWheel, { passive: false })
    return () => area.removeEventListener('wheel', onWheel)
  }, [])

  const stepZoom = (factor: number) => setView((v) => ({ ...v, zoom: clampZoom(v.zoom * factor) }))

  return (
    <Modal onClose={onClose} className="lib-mapview-modal">
      <div className="lib-mapview-backdrop" onClick={onClose} />
      <div className="lib-mapview-panel">
        <div className="lib-mapview-header">
          <div className="lib-mapview-title-block">
            <span className="lib-mapview-title">{map.name}</span>
            {map.description && <p className="lib-mapview-desc">{map.description}</p>}
          </div>
          <div className="lib-map-zoom-controls">
            <button type="button" className="lib-map-zoom-ctrl-btn" onClick={() => stepZoom(1 / 1.25)} aria-label="Diminuir zoom">
              −
            </button>
            <span className="lib-map-zoom-pct">{Math.round(view.zoom * 100)}%</span>
            <button type="button" className="lib-map-zoom-ctrl-btn" onClick={() => stepZoom(1.25)} aria-label="Aumentar zoom">
              +
            </button>
            <button type="button" className="lib-map-zoom-ctrl-btn lib-map-zoom-ctrl-fit" onClick={fitToScreen}>
              Ajustar
            </button>
          </div>
          <button type="button" className="lib-map-zoom-close" onClick={onClose} aria-label="Fechar">
            ×
          </button>
        </div>
        <div
          ref={areaRef}
          className="lib-mapview-area"
          style={{ cursor: drag ? 'grabbing' : 'grab' }}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            setDrag({ sx: e.clientX, sy: e.clientY, px: view.x, py: view.y })
          }}
          onPointerMove={(e) =>
            drag && setView((v) => ({ ...v, x: drag.px + e.clientX - drag.sx, y: drag.py + e.clientY - drag.sy }))
          }
          onPointerUp={() => setDrag(null)}
          onPointerCancel={() => setDrag(null)}
        >
          <div
            className="lib-map-zoom-content"
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`, transformOrigin: '0 0' }}
          >
            <img
              ref={imgRef}
              src={map.imageUrl ?? undefined}
              alt={map.name}
              className="lib-map-zoom-img"
              draggable={false}
              onLoad={() => {
                fitToScreen()
                setLoaded(true)
              }}
            />
            {map.gridType === 'square' && (
              <div
                className="lib-map-zoom-grid-square"
                style={{ backgroundSize: `${map.gridCellSizePx}px ${map.gridCellSizePx}px` }}
              />
            )}
            {map.gridType === 'hex' && <canvas ref={canvasRef} className="lib-map-zoom-grid-hex" />}
          </div>
        </div>
      </div>
    </Modal>
  )
}
