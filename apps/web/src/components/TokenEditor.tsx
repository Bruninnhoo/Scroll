import type { CharacterToken } from '@scrollforge/shared'
import { useEffect, useRef, useState } from 'react'
import { uploadImage } from '../api/endpoints'
import { useToast } from '../toast'
import { IconCheck, IconClose, IconEdit, IconSync } from './Icons'
import { Modal } from './Modal'

const PRESET_COLORS = ['#f2683c', '#d9434a', '#d0ab6b', '#6f9e5a', '#4fa59b', '#6f9fc0', '#9a7bc4', '#e9dfcf', '#5a5650']
const MODAL_SIZE = 260
const OUTPUT_SIZE = 140
const SCALE_RATIO = OUTPUT_SIZE / MODAL_SIZE

/** Token como a API devolve (chaves + URLs assinadas); as URLs são ignoradas na escrita. */
export type TokenValue = CharacterToken & { imageUrl?: string | null; thumbnailUrl?: string | null }

/** Imagem em edição: arquivo local (ainda não enviado) ou arte já hospedada. */
type Source = { url: string; file: File | null; key: string | null }

const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    if (!url.startsWith('blob:')) img.crossOrigin = 'anonymous' // presigned do R2: canvas não pode ficar "tainted"
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = url
  })

/**
 * Token circular 140×140 recortado no navegador. Nada é enviado antes de "Aplicar" (doc 05 §1.3:
 * cancelar não deixa órfãos no R2). `artUrl`/`artKey` permitem usar a arte da criatura como base.
 */
export function TokenEditor({
  value,
  onChange,
  artUrl,
  artKey,
}: {
  value: TokenValue
  onChange: (token: TokenValue) => void
  artUrl?: string | null
  artKey?: string | null
}) {
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const circleRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const [popoverOpen, setPopoverOpen] = useState(false)
  const [source, setSource] = useState<Source | null>(null)
  const [applying, setApplying] = useState(false)
  const [natural, setNatural] = useState({ w: 1, h: 1 })
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [scale, setScale] = useState(1)
  const [borderColor, setBorderColor] = useState(value.borderColor ?? PRESET_COLORS[0]!)

  useEffect(() => {
    if (value.borderColor) setBorderColor(value.borderColor)
  }, [value.borderColor])

  useEffect(() => {
    if (!popoverOpen) return
    const onDown = (e: MouseEvent) => {
      if (!popoverRef.current?.contains(e.target as Node)) setPopoverOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [popoverOpen])

  // Escala inicial: o menor lado da imagem cobre o círculo.
  useEffect(() => {
    if (!source) return
    loadImage(source.url)
      .then((img) => {
        setNatural({ w: img.naturalWidth, h: img.naturalHeight })
        setScale(MODAL_SIZE / Math.min(img.naturalWidth, img.naturalHeight))
        setOffset({ x: 0, y: 0 })
      })
      .catch(() => toast.error('Erro', 'Não foi possível carregar a imagem.'))
  }, [source, toast])

  // Zoom com a roda dentro do círculo (listener não-passivo para poder dar preventDefault).
  useEffect(() => {
    const el = circleRef.current
    if (!el || !source) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      setScale((s) => Math.max(0.2, Math.min(15, s * (e.deltaY < 0 ? 1.1 : 0.9))))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [source])

  const open = (next: Source) => {
    setPopoverOpen(false)
    setSource(next)
  }

  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) open({ url: URL.createObjectURL(file), file, key: null })
  }

  const drag = (e: React.MouseEvent) => {
    e.preventDefault()
    const start = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y }
    const onMove = (ev: MouseEvent) =>
      setOffset({ x: start.ox + ev.clientX - start.x, y: start.oy + ev.clientY - start.y })
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const apply = async () => {
    if (!source) return
    setApplying(true)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = OUTPUT_SIZE
      const ctx = canvas.getContext('2d')!
      ctx.beginPath()
      ctx.arc(OUTPUT_SIZE / 2, OUTPUT_SIZE / 2, OUTPUT_SIZE / 2, 0, Math.PI * 2)
      ctx.clip()
      const img = await loadImage(source.url)
      const s = scale * SCALE_RATIO
      const w = natural.w * s
      const h = natural.h * s
      ctx.drawImage(img, OUTPUT_SIZE / 2 + offset.x * SCALE_RATIO - w / 2, OUTPUT_SIZE / 2 + offset.y * SCALE_RATIO - h / 2, w, h)

      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'))
      if (!blob) throw new Error('canvas vazio')
      // Só agora os arquivos sobem: o original (se veio do disco) e a miniatura recortada.
      const imageKey = source.file ? await uploadImage(source.file, 'tokens') : source.key
      const thumbnailKey = await uploadImage(new File([blob], 'token.png', { type: 'image/png' }), 'tokens', value.thumbnailKey)

      onChange({
        ...value,
        imageKey,
        imageUrl: source.url,
        thumbnailKey,
        thumbnailUrl: URL.createObjectURL(blob),
        borderColor,
        crop: { offsetX: offset.x, offsetY: offset.y, scale },
      })
      setSource(null)
    } catch {
      toast.error('Erro', 'Não foi possível gerar o token.')
    } finally {
      setApplying(false)
    }
  }

  const pickColor = (c: string) => {
    setBorderColor(c)
    if (hasThumbnail) onChange({ ...value, borderColor: c })
  }

  // Remover limpa chave e URL (doc 05 §1.3: antes só a URL saía e o token "voltava").
  const remove = () => {
    setPopoverOpen(false)
    onChange({ ...value, imageKey: null, imageUrl: null, thumbnailKey: null, thumbnailUrl: null, crop: null })
  }

  const hasThumbnail = Boolean(value.thumbnailKey)
  const dispW = natural.w * scale
  const dispH = natural.h * scale

  const swatches = (onPick: (c: string) => void, size?: number) => (
    <div className="token-editor-colors" style={size ? { justifyContent: 'center' } : undefined}>
      {PRESET_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          className={`token-color-swatch${borderColor === c ? ' token-color-swatch--active' : ''}`}
          style={{ background: c, ...(size ? { width: size, height: size } : {}) }}
          onClick={() => onPick(c)}
          title={c}
          aria-label={`Cor ${c}`}
        />
      ))}
    </div>
  )

  return (
    <>
      <div className="token-editor" ref={popoverRef}>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          style={{ display: 'none' }}
          onChange={pickFile}
        />
        <button
          type="button"
          className={`token-editor-thumb${popoverOpen ? ' token-editor-thumb--active token-editor-thumb--open' : ''}`}
          style={{ borderColor }}
          onClick={() => setPopoverOpen((p) => !p)}
          title="Configurar token"
        >
          {hasThumbnail && value.thumbnailUrl ? (
            <img src={value.thumbnailUrl} alt="Token" draggable={false} />
          ) : (
            <span className="token-editor-placeholder">+</span>
          )}
          <div className="token-editor-thumb-overlay"><IconEdit /></div>
        </button>

        {popoverOpen && (
          <div className="token-popover">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ width: '100%' }}
              onClick={() => fileRef.current?.click()}
            >
              {hasThumbnail ? <><IconSync /> Alterar imagem</> : 'Enviar imagem'}
            </button>
            {artUrl && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ width: '100%', marginTop: '0.35rem' }}
                onClick={() => open({ url: artUrl, file: null, key: artKey ?? null })}
              >
                ⟳ Usar arte como base
              </button>
            )}
            {hasThumbnail && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ width: '100%', marginTop: '0.35rem' }}
                onClick={remove}
              >
                <IconClose /> Remover token
              </button>
            )}
            <div className="token-popover-divider" />
            <p className="token-popover-label">Cor da borda</p>
            {swatches(pickColor)}
            <div className="token-popover-footer">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPopoverOpen(false)}>
                Fechar
              </button>
            </div>
          </div>
        )}
      </div>

      {source && (
        <Modal onClose={() => !applying && setSource(null)} className="token-modal-backdrop">
          <div className="token-modal-card">
            <h3 className="token-modal-title">Configurar token</h3>
            <p className="token-modal-hint">Arraste para reposicionar · Scroll para zoom</p>
            <div ref={circleRef} className="token-modal-circle" style={{ borderColor }} onMouseDown={drag}>
              <img
                src={source.url}
                alt=""
                draggable={false}
                style={{
                  position: 'absolute',
                  width: dispW,
                  height: dispH,
                  left: MODAL_SIZE / 2 + offset.x - dispW / 2,
                  top: MODAL_SIZE / 2 + offset.y - dispH / 2,
                  pointerEvents: 'none',
                  userSelect: 'none',
                }}
              />
            </div>
            {swatches(setBorderColor, 28)}
            <div className="token-modal-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSource(null)} disabled={applying}>
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" onClick={apply} disabled={applying}>
                {applying ? 'Aplicando…' : <><IconCheck /> Aplicar token</>}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
