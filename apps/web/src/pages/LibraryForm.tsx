import type { Visibility } from '@scrollforge/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import Cropper, { type Area } from 'react-easy-crop'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { errorMessage, fieldErrors } from '../api/client'
import { librariesApi, uploadImage } from '../api/endpoints'
import type { LibraryDetail } from '../api/types'
import { Modal } from '../components/Modal'
import { TagInput } from '../components/TagInput'
import { useRpgSystems } from '../hooks/useRpgSystems'
import { useToast } from '../toast'

const MAX_BYTES = 10 * 1024 * 1024

/** Saída de cada recorte: banner 1200×375 (16:5) e ícone 256×256. */
const CROPS = {
  banner: { w: 1200, h: 375, quality: 0.85, name: 'thumbnail.jpg', title: 'Enquadrar Thumbnail', res: '1200 × 375 px · proporção 16:5' },
  icon: { w: 256, h: 256, quality: 0.9, name: 'icon.jpg', title: 'Enquadrar Ícone', res: '256 × 256 px · proporção 1:1' },
} as const
type CropKind = keyof typeof CROPS

async function cropToFile(src: string, area: Area, kind: CropKind) {
  const { w, h, quality, name } = CROPS[kind]
  const img = new Image()
  img.src = src
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')?.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, w, h)
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', quality))
  if (!blob) throw new Error('Não foi possível processar a imagem.')
  return new File([blob], name, { type: 'image/jpeg' })
}

export function LibraryForm() {
  const { libraryId } = useParams()
  const library = useQuery({
    queryKey: ['library', libraryId],
    queryFn: () => librariesApi.get(libraryId ?? ''),
    enabled: !!libraryId,
  })

  if (!libraryId) return <Form />
  if (library.isLoading) {
    return (
      <div className="lib-page">
        <div className="container">
          <div className="chars-loading" style={{ marginTop: '6rem' }}>
            Carregando...
          </div>
        </div>
      </div>
    )
  }
  // RF-B08: só o criador edita; 404 (RN-13) ou biblioteca alheia voltam à listagem.
  if (!library.data) return <Navigate to="/library" replace />
  if (!library.data.isMine) return <Navigate to={`/library/${libraryId}`} replace />
  return <Form library={library.data} />
}

/** Uma imagem do formulário: chave atual, preview e arquivo recortado aguardando o submit. */
type Img = { key: string | null; preview: string | null; pending: File | null }

function Form({ library }: { library?: LibraryDetail }) {
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { data: systems } = useRpgSystems()

  const [name, setName] = useState(library?.name ?? '')
  const [description, setDescription] = useState(library?.description ?? '')
  const [systemId, setSystemId] = useState(library?.systemId ?? '')
  const [visibility, setVisibility] = useState<Visibility>(library?.visibility ?? 'public')
  const [tags, setTags] = useState(library?.tags ?? [])
  const [images, setImages] = useState<Record<CropKind, Img>>({
    banner: { key: library?.thumbnailKey ?? null, preview: library?.thumbnailUrl ?? null, pending: null },
    icon: { key: library?.iconKey ?? null, preview: library?.iconUrl ?? null, pending: null },
  })
  const [cropping, setCropping] = useState<{ kind: CropKind; src: string } | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const bannerInput = useRef<HTMLInputElement>(null)
  const iconInput = useRef<HTMLInputElement>(null)

  const pickFile = (kind: CropKind) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // permite escolher o mesmo arquivo de novo
    if (!file) return
    if (file.size > MAX_BYTES) return toast.error('Imagem muito grande', 'O arquivo deve ter no máximo 10 MB.')
    setCropping({ kind, src: URL.createObjectURL(file) })
  }

  // Remover zera também a chave (o legado só limpava o preview e reenviava a chave antiga).
  const clearImage = (kind: CropKind) => setImages((prev) => ({ ...prev, [kind]: { key: null, preview: null, pending: null } }))

  const save = useMutation({
    mutationFn: async () => {
      // Upload só no submit (evita órfãos no R2); reaproveita a chave existente quando há.
      const upload = async ({ key, pending }: Img) => (pending ? uploadImage(pending, 'libraries', key) : key)
      const body = {
        name: name.trim(),
        description: description.trim() || null,
        thumbnailKey: await upload(images.banner),
        iconKey: await upload(images.icon),
        systemId: systemId || null,
        visibility,
        tags,
      }
      return library ? librariesApi.update(library.id, body) : librariesApi.create(body)
    },
    onSuccess: async (saved) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['libraries'] }),
        queryClient.invalidateQueries({ queryKey: ['library', saved.id] }),
      ])
      toast.success(library ? 'Salvo!' : 'Criada!', library ? 'Biblioteca atualizada com sucesso.' : 'Biblioteca criada com sucesso.')
      navigate(`/library/${saved.id}`)
    },
    onError: (err) => {
      setErrors(fieldErrors(err))
      toast.error('Erro', errorMessage(err))
    },
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setErrors({ name: 'Nome é obrigatório' })
    setErrors({})
    save.mutate()
  }

  const backTo = library ? `/library/${library.id}` : '/library'

  return (
    <>
      {cropping && (
        <CropModal
          kind={cropping.kind}
          src={cropping.src}
          onCancel={() => {
            URL.revokeObjectURL(cropping.src)
            setCropping(null)
          }}
          onApply={async (area) => {
            try {
              const file = await cropToFile(cropping.src, area, cropping.kind)
              setImages((prev) => ({
                ...prev,
                [cropping.kind]: { ...prev[cropping.kind], preview: URL.createObjectURL(file), pending: file },
              }))
            } catch (err) {
              toast.error('Erro', errorMessage(err))
            }
            URL.revokeObjectURL(cropping.src)
            setCropping(null)
          }}
        />
      )}

      <div className="lib-page">
        <div className="container">
          <div className="lib-breadcrumb">
            <Link to="/library">Biblioteca</Link>
            {library && (
              <>
                <span>›</span>
                <Link to={backTo}>{library.name}</Link>
              </>
            )}
            <span>›</span>
            <span>{library ? 'Editar' : 'Nova Biblioteca'}</span>
          </div>

          <div className="lib-form-header">
            <h1 className="chars-title">{library ? 'Editar Biblioteca' : 'Nova Biblioteca'}</h1>
          </div>

          <form onSubmit={submit} className="lib-form" noValidate>
            <div className="lib-form-body">
              <div className="lib-form-section">
                {/* Banner + ícone sobrepostos — reflete o visual do card final */}
                <div className="lib-thumb-upload-wrap">
                  <input type="file" accept="image/*" ref={bannerInput} hidden onChange={pickFile('banner')} />
                  <div
                    className="lib-thumb-upload"
                    role="button"
                    tabIndex={0}
                    onClick={() => bannerInput.current?.click()}
                    onKeyDown={(e) => e.key === 'Enter' && bannerInput.current?.click()}
                  >
                    {images.banner.preview ? (
                      <>
                        <img src={images.banner.preview} alt="Preview" className="lib-thumb-preview-img" />
                        <div className="lib-thumb-overlay">
                          <span className="lib-thumb-overlay-text">Clique para alterar banner</span>
                        </div>
                        <button
                          type="button"
                          className="lib-thumb-remove"
                          aria-label="Remover banner"
                          onClick={(e) => {
                            e.stopPropagation()
                            clearImage('banner')
                          }}
                        >
                          ×
                        </button>
                      </>
                    ) : (
                      <div className="lib-thumb-empty">
                        <span className="lib-thumb-empty-icon">🖼️</span>
                        <span className="lib-thumb-empty-label">Clique para adicionar banner</span>
                        <span className="lib-thumb-empty-sub">JPG, PNG ou WebP · máx. 10 MB · 1200 × 375 px</span>
                      </div>
                    )}
                  </div>

                  <input type="file" accept="image/*" ref={iconInput} hidden onChange={pickFile('icon')} />
                  <div
                    className="lib-icon-upload lib-icon-upload--overlay"
                    role="button"
                    tabIndex={0}
                    onClick={() => iconInput.current?.click()}
                    onKeyDown={(e) => e.key === 'Enter' && iconInput.current?.click()}
                    title="Ícone da biblioteca · 256 × 256 px"
                  >
                    {images.icon.preview ? (
                      <>
                        <img src={images.icon.preview} alt="Ícone" className="lib-icon-preview-img" />
                        <div className="lib-thumb-overlay">
                          <span className="lib-icon-overlay-text">Alterar</span>
                        </div>
                        <button
                          type="button"
                          className="lib-thumb-remove lib-thumb-remove--sm"
                          aria-label="Remover ícone"
                          onClick={(e) => {
                            e.stopPropagation()
                            clearImage('icon')
                          }}
                        >
                          ×
                        </button>
                      </>
                    ) : (
                      <div className="lib-thumb-empty lib-thumb-empty--icon">
                        <span className="lib-thumb-empty-icon--sm">✦</span>
                        <span className="lib-icon-empty-label">Ícone</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="lib-form-grid-2">
                  <div className="form-group lib-form-span-2">
                    <label className="form-label" htmlFor="lib-name">
                      Nome *
                    </label>
                    <input
                      id="lib-name"
                      className={`form-input ${errors.name ? 'input-error' : ''}`}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Nome da biblioteca"
                      required
                    />
                    {errors.name && <span className="form-error">{errors.name}</span>}
                  </div>

                  <div className="form-group lib-form-span-2">
                    <label className="form-label" htmlFor="lib-description">
                      Descrição
                    </label>
                    <textarea
                      id="lib-description"
                      className="form-input"
                      rows={4}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Descreva o conteúdo e propósito desta biblioteca..."
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="lib-system">
                      Sistema RPG
                    </label>
                    <select
                      id="lib-system"
                      className="form-input form-select"
                      value={systemId}
                      onChange={(e) => setSystemId(e.target.value)}
                    >
                      <option value="">Genérico</option>
                      {systems?.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="lib-visibility">
                      Visibilidade
                    </label>
                    <select
                      id="lib-visibility"
                      className="form-input form-select"
                      value={visibility}
                      onChange={(e) => setVisibility(e.target.value as Visibility)}
                    >
                      <option value="public">Público</option>
                      <option value="private">Privado</option>
                      <option value="unlisted">Não listado</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <span className="form-label">Tags</span>
                    <TagInput value={tags} onChange={setTags} placeholder="fantasia, dnd5e... (Enter para adicionar)" />
                    {errors.tags && <span className="form-error">{errors.tags}</span>}
                  </div>
                </div>
              </div>
            </div>

            <div className="lib-form-footer">
              <Link to={backTo} className="btn btn-ghost">
                Cancelar
              </Link>
              <button type="submit" className="btn btn-primary" disabled={save.isPending}>
                {save.isPending ? 'Salvando...' : library ? 'Salvar Alterações' : 'Criar Biblioteca'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  )
}

function CropModal({
  kind,
  src,
  onApply,
  onCancel,
}: {
  kind: CropKind
  src: string
  onApply: (area: Area) => void
  onCancel: () => void
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<Area | null>(null)
  const icon = kind === 'icon'
  const { title, res } = CROPS[kind]

  return (
    <Modal onClose={onCancel} className="crop-modal-backdrop">
      <div className={`crop-modal ${icon ? 'crop-modal--icon' : ''}`}>
        <div className="crop-modal-header">
          <span className="crop-modal-title">{title}</span>
          <span className="crop-modal-res">{res}</span>
        </div>
        <div className={`crop-modal-canvas-area ${icon ? 'crop-modal-canvas-area--icon' : ''}`}>
          <Cropper
            image={src}
            crop={crop}
            zoom={zoom}
            aspect={icon ? 1 : 16 / 5}
            cropShape={icon ? 'round' : 'rect'}
            showGrid={!icon}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, px) => setArea(px)}
          />
        </div>
        <div className={`crop-modal-controls ${icon ? 'crop-modal-controls--icon' : ''}`}>
          <label className="crop-zoom-label">
            Zoom
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="crop-zoom-slider"
            />
          </label>
          <div className="crop-modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onCancel}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary" disabled={!area} onClick={() => area && onApply(area)}>
              Aplicar
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
