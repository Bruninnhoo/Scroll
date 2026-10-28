import type { UploadFolder } from '@scrollforge/shared'
import { useRef, useState, type ReactNode } from 'react'
import Cropper, { type Area } from 'react-easy-crop'
import type { z } from 'zod'
import { uploadImage } from '../../api/endpoints'
import { useToast } from '../../toast'
import { IconCamera, IconClose } from '../Icons'
import { Modal } from '../Modal'

/** Imagem em edição: arquivo local ainda não enviado e/ou URL de preview (null = sem imagem). */
export type PendingImage = { file: File | null; url: string | null }

export const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif'

/** Sobe só no submit (evita órfãos no R2) e reaproveita a chave atual; sem imagem → `null` (remove de verdade). */
export async function resolveImageKey(img: PendingImage, folder: z.infer<typeof UploadFolder>, currentKey: string | null) {
  if (img.file) return uploadImage(img.file, folder, currentKey)
  return img.url ? currentKey : null
}

/** Recorta para um quadrado `size`×`size` em JPEG (arte de criatura: 512). */
async function cropToFile(src: string, area: Area, size: number) {
  const img = new Image()
  img.src = src
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  canvas.getContext('2d')!.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, size, size)
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.88))
  if (!blob) throw new Error('canvas vazio')
  return new File([blob], 'art.jpg', { type: 'image/jpeg' })
}

/** Zona de upload (`.lib-drop`) com preview, trocar e remover; com `crop`, passa antes por um recorte 1:1. */
export function ImageField({
  value,
  onChange,
  maxMb = 10,
  crop,
  className,
  overlayText,
  empty,
  label,
}: {
  value: PendingImage
  onChange: (next: PendingImage) => void
  maxMb?: number
  crop?: number
  className: string
  overlayText: string
  empty: ReactNode
  label: string
}) {
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<Area | null>(null)

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > maxMb * 1024 * 1024) return toast.error('Arquivo muito grande', `A imagem deve ter no máximo ${maxMb} MB.`)
    const url = URL.createObjectURL(file)
    if (crop) setCropSrc(url)
    else onChange({ file, url })
  }

  const closeCrop = () => {
    setCropSrc(null)
    setPos({ x: 0, y: 0 })
    setZoom(1)
  }

  const applyCrop = async () => {
    if (!cropSrc || !area || !crop) return
    try {
      const file = await cropToFile(cropSrc, area, crop)
      onChange({ file, url: URL.createObjectURL(file) })
    } catch {
      toast.error('Erro', 'Não foi possível recortar a imagem.')
    }
    closeCrop()
  }

  return (
    <>
      <input ref={fileRef} type="file" accept={ACCEPT} style={{ display: 'none' }} onChange={pick} />
      <div
        className={`lib-drop ${className}${value.url ? ' lib-drop--filled' : ''}`}
        onClick={() => fileRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          fileRef.current?.click()
        }}
        role="button"
        tabIndex={0}
        aria-label={value.url ? overlayText : label}
      >
        {value.url ? (
          <>
            <img src={value.url} alt="" />
            <div className="lib-drop-overlay">
              <IconCamera /> {overlayText}
            </div>
            <button
              type="button"
              className="lib-drop-remove"
              aria-label="Remover imagem"
              onClick={(e) => {
                e.stopPropagation()
                onChange({ file: null, url: null })
              }}
            >
              <IconClose />
            </button>
          </>
        ) : (
          empty
        )}
      </div>

      {cropSrc && crop && (
        <Modal onClose={closeCrop} className="crop-modal-backdrop">
          <div className="crop-modal crop-modal--icon">
            <div className="crop-modal-header">
              <span className="crop-modal-title">Enquadrar arte</span>
              <span className="crop-modal-res">{crop} × {crop} px · proporção 1:1</span>
            </div>
            <div className="crop-modal-canvas-area crop-modal-canvas-area--icon">
              <Cropper
                image={cropSrc}
                crop={pos}
                zoom={zoom}
                aspect={1}
                onCropChange={setPos}
                onZoomChange={setZoom}
                onCropComplete={(_, px) => setArea(px)}
              />
            </div>
            <div className="crop-modal-controls crop-modal-controls--icon">
              <label className="crop-zoom-label">
                Zoom
                <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="crop-zoom-slider" />
              </label>
              <div className="crop-modal-actions">
                <button type="button" className="btn btn-ghost" onClick={closeCrop}>Cancelar</button>
                <button type="button" className="btn btn-primary" onClick={applyCrop}>Aplicar</button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

/** Conteúdo vazio padrão de uma zona de upload. */
export function DropEmpty({ icon, label, sub }: { icon: ReactNode; label: string; sub?: string }) {
  return (
    <div className="lib-drop-empty">
      <span className="lib-drop-icon">{icon}</span>
      <span className="lib-drop-label">{label}</span>
      {sub && <span className="lib-drop-sub">{sub}</span>}
    </div>
  )
}
