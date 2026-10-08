import type { GridType } from '@scrollforge/shared'
import { useEffect, useRef, useState } from 'react'
import { LoadingScreen } from '../components/Layout'
import { Modal } from '../components/Modal'
import { TagInput } from '../components/TagInput'
import { ContentFormShell, useContentForm, type ContentFormCtx } from '../components/library-forms/ContentForm'
import { ACCEPT, resolveImageKey, type PendingImage } from '../components/library-forms/ImageField'
import { useToast } from '../toast'

const GRID_TYPES: { value: GridType; label: string }[] = [
  { value: 'none', label: 'Sem grade' },
  { value: 'square', label: 'Quadrada' },
  { value: 'hex', label: 'Hexagonal' },
]
const PRESETS = [50, 70, 100]
const MAX_MB = 50

/** Desenha a grade recortada ao retângulo da imagem; `cell` já na escala do canvas. */
function drawGrid(ctx: CanvasRenderingContext2D, type: GridType, cell: number, x: number, y: number, w: number, h: number) {
  if (type === 'none' || cell <= 0) return
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.beginPath()
  if (type === 'square') {
    for (let gx = x; gx <= x + w; gx += cell) {
      ctx.moveTo(gx, y)
      ctx.lineTo(gx, y + h)
    }
    for (let gy = y; gy <= y + h; gy += cell) {
      ctx.moveTo(x, gy)
      ctx.lineTo(x + w, gy)
    }
  } else {
    // Hexágonos de topo plano, colunas deslocadas meia altura (mesmo desenho do legado).
    const r = cell / 2
    const hh = Math.sqrt(3) * r
    for (let col = -1; col * 1.5 * r < w + 2 * r; col++) {
      for (let row = -1; row * hh < h + hh; row++) {
        const cx = x + col * 1.5 * r + r
        const cy = y + row * hh + (col % 2 ? hh / 2 : 0) + hh / 2
        for (let i = 0; i <= 6; i++) {
          const a = (Math.PI / 3) * i
          const px = cx + r * Math.cos(a)
          const py = cy + r * Math.sin(a)
          if (i === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
      }
    }
  }
  ctx.stroke()
  ctx.restore()
}

export function LibraryMapForm() {
  const ctx = useContentForm('map')
  if (ctx.loading) return <LoadingScreen label="Carregando..." />
  return <MapForm ctx={ctx} />
}

function MapForm({ ctx }: { ctx: ContentFormCtx<'map'> }) {
  const toast = useToast()
  const map = ctx.content
  const fileRef = useRef<HTMLInputElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const [form, setForm] = useState({ name: map?.name ?? '', description: map?.description ?? '', tags: map?.tags ?? [] })
  const [image, setImage] = useState<PendingImage>({ file: null, url: map?.imageUrl ?? null })
  // C13: grade do mapa é `gridType` + `gridCellSizePx` de verdade (doc 05 §1.1: o tamanho se perdia).
  const [gridType, setGridType] = useState<GridType>(map?.gridType ?? 'square')
  const [cell, setCell] = useState(map?.gridCellSizePx ?? 70)
  const [zoomOpen, setZoomOpen] = useState(false)

  // Preview: canvas sobre a área visível da imagem (object-fit: contain), grade na escala do preview.
  const drawPreview = () => {
    const canvas = canvasRef.current
    const img = imgRef.current
    if (!canvas || !img?.naturalWidth || !canvas.parentElement) return
    const box = canvas.parentElement.getBoundingClientRect()
    const el = img.getBoundingClientRect()
    canvas.width = box.width
    canvas.height = box.height
    const c = canvas.getContext('2d')!
    c.clearRect(0, 0, canvas.width, canvas.height)
    const ratio = Math.min(el.width / img.naturalWidth, el.height / img.naturalHeight)
    const w = img.naturalWidth * ratio
    const h = img.naturalHeight * ratio
    c.strokeStyle = 'rgba(255, 215, 0, 0.5)'
    c.lineWidth = 1
    drawGrid(c, gridType, cell * ratio, el.left - box.left + (el.width - w) / 2, el.top - box.top + (el.height - h) / 2, w, h)
  }
  useEffect(drawPreview, [gridType, cell, image.url])

  const pick = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return
    if (file.size > MAX_MB * 1024 * 1024) return toast.error('Arquivo muito grande', `O arquivo deve ter no máximo ${MAX_MB} MB.`)
    setImage({ file, url: URL.createObjectURL(file) })
    setZoomOpen(true)
  }

  const submit = () => {
    if (!form.name.trim()) return toast.error('Atenção', 'Nome é obrigatório.')
    if (!image.url) return toast.error('Atenção', 'A imagem do mapa é obrigatória.')
    ctx.save.mutate(async () => ({
      ...form,
      imageKey: (await resolveImageKey(image, 'maps', map?.imageKey ?? null)) ?? '',
      gridType,
      gridCellSizePx: cell,
    }))
  }

  return (
    <ContentFormShell ctx={ctx} onSubmit={submit}>
      <div className="lib-form-section">
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT}
          style={{ display: 'none' }}
          onChange={(e) => {
            pick(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <div
          className={`lib-map-upload${image.url ? ' lib-map-upload--filled' : ''}`}
          role="button"
          tabIndex={0}
          onClick={() => (image.url ? setZoomOpen(true) : fileRef.current?.click())}
          onKeyDown={(e) => e.key === 'Enter' && (image.url ? setZoomOpen(true) : fileRef.current?.click())}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            pick(e.dataTransfer.files[0])
          }}
        >
          {image.url ? (
            <>
              <img ref={imgRef} src={image.url} alt="Preview do mapa" className="lib-map-upload-img" onLoad={drawPreview} />
              <div className="lib-map-upload-canvas-wrap">
                <canvas ref={canvasRef} className="lib-map-upload-canvas" />
              </div>
              <div className="lib-map-upload-overlay">
                <span className="lib-map-upload-overlay-text">Configurar Grade</span>
              </div>
              <button
                type="button"
                className="lib-map-change-btn"
                title="Trocar imagem"
                aria-label="Trocar imagem"
                onClick={(e) => {
                  e.stopPropagation()
                  fileRef.current?.click()
                }}
              >
                ↺
              </button>
              <button
                type="button"
                className="lib-thumb-remove"
                aria-label="Remover imagem"
                onClick={(e) => {
                  e.stopPropagation()
                  setImage({ file: null, url: null })
                }}
              >
                ×
              </button>
              {image.file && (
                <div className="lib-map-upload-file-info">
                  {image.file.name} · {(image.file.size / 1024 / 1024).toFixed(1)} MB
                </div>
              )}
            </>
          ) : (
            <div className="lib-map-upload-empty">
              <svg className="lib-map-upload-icon" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                <rect x="4" y="8" width="40" height="32" rx="3" stroke="currentColor" strokeWidth="2" />
                <path d="M4 32l10-10 8 8 8-10 14 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="34" cy="18" r="3" stroke="currentColor" strokeWidth="2" />
              </svg>
              <span className="lib-map-upload-empty-label">Clique ou arraste para adicionar o mapa</span>
              <span className="lib-map-upload-empty-sub">PNG, JPG ou WebP · máx. {MAX_MB} MB</span>
            </div>
          )}
        </div>

        <div className="lib-form-grid-2">
          <div className="form-group lib-form-span-2">
            <label className="form-label" htmlFor="map-name">Nome *</label>
            <input id="map-name" className="form-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nome do mapa" required />
          </div>
          <div className="form-group lib-form-span-2">
            <label className="form-label" htmlFor="map-desc">Descrição</label>
            <textarea
              id="map-desc"
              className="form-input"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Descreva o local representado no mapa..."
            />
          </div>
          <div className="form-group lib-form-span-2">
            <label className="form-label">Tags</label>
            <TagInput value={form.tags} onChange={(tags) => setForm({ ...form, tags })} placeholder="floresta, dungeon, cidade... (Enter para adicionar)" />
          </div>
        </div>
      </div>

      {zoomOpen && image.url && (
        <GridModal src={image.url} gridType={gridType} cell={cell} onGridType={setGridType} onCell={setCell} onClose={() => setZoomOpen(false)} />
      )}
    </ContentFormShell>
  )
}

/** Pré-visualização em tamanho real com zoom (roda/botões), pan (arrastar) e configuração da grade. */
function GridModal({ src, gridType, cell, onGridType, onCell, onClose }: {
  src: string
  gridType: GridType
  cell: number
  onGridType: (t: GridType) => void
  onCell: (px: number) => void
  onClose: () => void
}) {
  const areaRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)

  const fit = () => {
    const area = areaRef.current
    const img = imgRef.current
    if (!area || !img?.naturalWidth) return
    const zoom = Math.min((area.clientWidth - 64) / img.naturalWidth, (area.clientHeight - 64) / img.naturalHeight, 1)
    setView({ zoom, x: (area.clientWidth - img.naturalWidth * zoom) / 2, y: (area.clientHeight - img.naturalHeight * zoom) / 2 })
  }

  const drawGridLayer = () => {
    const canvas = canvasRef.current
    const img = imgRef.current
    if (!canvas || !img?.naturalWidth) return
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const c = canvas.getContext('2d')!
    c.strokeStyle = 'rgba(255, 215, 0, 0.6)'
    c.lineWidth = 2
    drawGrid(c, gridType, cell, 0, 0, canvas.width, canvas.height)
  }
  useEffect(drawGridLayer, [gridType, cell])

  // Zoom centrado no cursor; listener não-passivo para poder dar preventDefault.
  useEffect(() => {
    const area = areaRef.current
    if (!area) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = area.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      setView((v) => {
        const zoom = Math.min(Math.max(v.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), 0.05), 8)
        return { zoom, x: mx - ((mx - v.x) / v.zoom) * zoom, y: my - ((my - v.y) / v.zoom) * zoom }
      })
    }
    area.addEventListener('wheel', onWheel, { passive: false })
    return () => area.removeEventListener('wheel', onWheel)
  }, [])

  const drag = (e: React.MouseEvent) => {
    if (e.button !== 0) return
    const start = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }
    setDragging(true)
    const onMove = (ev: MouseEvent) => setView((v) => ({ ...v, x: start.vx + ev.clientX - start.x, y: start.vy + ev.clientY - start.y }))
    const onUp = () => {
      setDragging(false)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const zoomBy = (f: number) => setView((v) => ({ ...v, zoom: Math.min(Math.max(v.zoom * f, 0.05), 8) }))

  return (
    <Modal onClose={onClose} className="lib-map-zoom-modal">
      <div className="lib-map-zoom-backdrop" onClick={onClose} />
      <div className="lib-map-zoom-panel">
        <div className="lib-map-zoom-header">
          <span className="lib-map-zoom-title">Pré-visualização do Mapa</span>
          <div className="lib-map-zoom-controls">
            <button type="button" className="lib-map-zoom-ctrl-btn" aria-label="Diminuir zoom" onClick={() => zoomBy(1 / 1.25)}>−</button>
            <span className="lib-map-zoom-pct">{Math.round(view.zoom * 100)}%</span>
            <button type="button" className="lib-map-zoom-ctrl-btn" aria-label="Aumentar zoom" onClick={() => zoomBy(1.25)}>+</button>
            <button type="button" className="lib-map-zoom-ctrl-btn lib-map-zoom-ctrl-fit" onClick={fit}>Ajustar</button>
          </div>
          <button type="button" className="btn btn-primary btn-sm lib-map-zoom-confirm" onClick={onClose}>Definir</button>
          <button type="button" className="lib-map-zoom-close" aria-label="Fechar" onClick={onClose}>×</button>
        </div>

        <div ref={areaRef} className="lib-map-zoom-area" onMouseDown={drag} style={{ cursor: dragging ? 'grabbing' : 'grab' }}>
          <div className="lib-map-zoom-content" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`, transformOrigin: '0 0' }}>
            <img
              ref={imgRef}
              src={src}
              alt="Mapa"
              className="lib-map-zoom-img"
              draggable={false}
              onLoad={() => {
                fit()
                drawGridLayer()
              }}
            />
            <canvas ref={canvasRef} className="lib-map-zoom-grid-hex" />
          </div>
        </div>

        <div className="lib-map-zoom-grid-bar">
          <div className="lib-map-zoom-grid-bar-types">
            {GRID_TYPES.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className={`lib-map-grid-type-btn${gridType === value ? ' lib-map-grid-type-btn--active' : ''}`}
                onClick={() => onGridType(value)}
              >
                {label}
              </button>
            ))}
          </div>

          {gridType !== 'none' && (
            <div className="lib-map-zoom-grid-bar-size">
              <input
                type="range"
                className="lib-map-grid-size-slider"
                aria-label="Tamanho da célula"
                min={20}
                max={200}
                step={2}
                value={cell}
                onChange={(e) => onCell(Number(e.target.value))}
              />
              <span className="lib-map-grid-size-value">{cell}px</span>
              <div className="lib-map-grid-presets">
                {PRESETS.map((px) => (
                  <button
                    key={px}
                    type="button"
                    className={`lib-map-grid-preset-btn${cell === px ? ' lib-map-grid-preset-btn--active' : ''}`}
                    onClick={() => onCell(px)}
                  >
                    {px}px
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
