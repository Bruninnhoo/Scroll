import type { CampaignStatus } from '@scrollforge/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { errorMessage, fieldErrors } from '../api/client'
import { campaignsApi, uploadImage } from '../api/endpoints'
import type { Campaign, RpgSystem } from '../api/types'
import { LoadingScreen } from '../components/Layout'
import { TagInput } from '../components/TagInput'
import { useRpgSystems } from '../hooks/useRpgSystems'
import { useToast } from '../toast'

const IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/gif'

export function CampaignForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const systems = useRpgSystems()
  const campaign = useQuery({ queryKey: ['campaign', id], queryFn: () => campaignsApi.get(id!), enabled: Boolean(id) })

  const loadError = systems.error ?? campaign.error
  useEffect(() => {
    if (!loadError) return
    toast.error('Erro', errorMessage(loadError))
    navigate('/campaigns', { replace: true })
  }, [loadError, toast, navigate])

  if (!systems.data || (id && !campaign.data)) return <LoadingScreen label="Preparando o salão..." />
  // Montado só com os dados prontos: o estado inicial do formulário sai direto deles.
  return <CampaignFormBody key={id ?? 'new'} systems={systems.data} campaign={campaign.data} />
}

function CampaignFormBody({ systems, campaign }: { systems: RpgSystem[]; campaign?: Campaign }) {
  const isEdit = Boolean(campaign)
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)

  const [name, setName] = useState(campaign?.name ?? '')
  const [description, setDescription] = useState(campaign?.description ?? '')
  const [systemId, setSystemId] = useState(campaign?.systemId ?? systems[0]?.id ?? '')
  const [maxPlayers, setMaxPlayers] = useState(campaign?.maxPlayers?.toString() ?? '')
  const [status, setStatus] = useState<CampaignStatus>(campaign?.status ?? 'active')
  const [tags, setTags] = useState(campaign?.tags ?? [])
  // Capa: a chave atual fica até o submit; o arquivo novo só sobe ao salvar (sem órfãos no R2).
  const [coverKey, setCoverKey] = useState(campaign?.coverImageKey ?? null)
  const [coverPreview, setCoverPreview] = useState(campaign?.coverImageUrl ?? '')
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState('')

  const clearError = (field: string) => {
    setErrors(({ [field]: _, ...rest }) => rest)
    setServerError('')
  }

  const pickCover = (file: File | undefined) => {
    if (!file) return
    setCoverFile(file)
    setCoverPreview(URL.createObjectURL(file))
  }

  const removeCover = () => {
    setCoverFile(null)
    setCoverPreview('')
    setCoverKey(null)
  }

  const save = useMutation({
    mutationFn: async () => {
      // Reaproveita a chave antiga (substituição in-place) quando há uma.
      const coverImageKey = coverFile ? await uploadImage(coverFile, 'campaigns', campaign?.coverImageKey) : coverKey
      const body = {
        name: name.trim(),
        systemId,
        // null limpa no PATCH (antes `undefined` mantinha o valor antigo).
        description: description || null,
        maxPlayers: maxPlayers === '' ? null : Number(maxPlayers),
        coverImageKey,
        tags,
      }
      return campaign ? campaignsApi.update(campaign.id, { ...body, status }) : campaignsApi.create(body)
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['campaign', saved.id] })
      void queryClient.invalidateQueries({ queryKey: ['campaigns'] })
      if (isEdit) toast.success('Campanha Atualizada', 'As runas foram gravadas.')
      else toast.success('Campanha Criada', 'Sua aventura foi forjada!')
      navigate('/campaigns')
    },
    onError: (err) => {
      setErrors(fieldErrors(err))
      setServerError(errorMessage(err))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setServerError('')
    // Mesmas mensagens do CampaignInput do servidor.
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Nome é obrigatório'
    if (!systemId) errs.systemId = 'Sistema é obrigatório'
    if (maxPlayers !== '' && !(Number.isInteger(Number(maxPlayers)) && Number(maxPlayers) >= 1)) {
      errs.maxPlayers = 'Máximo de jogadores deve ser no mínimo 1'
    }
    setErrors(errs)
    const first = Object.keys(errs)[0]
    if (first) {
      document.getElementById(`cf-${first}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    save.mutate()
  }

  return (
    <div className="chars-page">
      <div className="container">
        <div className="chars-header">
          <div>
            <p className="chars-overline">{isEdit ? 'Editar Campanha' : 'Nova Campanha'}</p>
            <h1 className="chars-title">{isEdit ? 'Atualizar Campanha' : 'Forjar Campanha'}</h1>
          </div>
          <Link to="/campaigns" className="btn btn-ghost">
            ← Voltar
          </Link>
        </div>

        {serverError && (
          <div className="auth-error" style={{ marginBottom: '1.5rem' }}>
            {serverError}
          </div>
        )}

        <form onSubmit={submit} noValidate>
          <div className="char-form-section">
            <div className="char-form-section-title">Identificação</div>

            {coverPreview ? (
              <div className="camp-banner-preview">
                <img src={coverPreview} alt="Banner" />
                <button type="button" className="camp-banner-remove" onClick={removeCover}>
                  ✕ Remover
                </button>
              </div>
            ) : (
              <div
                className="camp-banner-upload"
                role="button"
                tabIndex={0}
                onClick={() => fileRef.current?.click()}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  pickCover(e.dataTransfer.files[0])
                }}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept={IMAGE_TYPES}
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    pickCover(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
                <span className="camp-banner-upload-icon">🖼</span>
                <span className="camp-banner-upload-hint">
                  Arraste a arte da sua campanha ou clique para fazer upload
                </span>
                <span className="camp-banner-upload-sub">PNG, JPG, WEBP ou GIF · máx. 10 MB</span>
              </div>
            )}

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="cf-name">
                  Nome da Campanha <span className="attr-required">*</span>
                </label>
                <input
                  id="cf-name"
                  className={`form-input ${errors.name ? 'input-error' : ''}`}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    clearError('name')
                  }}
                  placeholder="Ex: A Maldição de Strahd"
                />
                {errors.name && <span className="form-error">{errors.name}</span>}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="cf-systemId">
                  Sistema <span className="attr-required">*</span>
                </label>
                <select
                  id="cf-systemId"
                  className={`form-input form-select ${errors.systemId ? 'input-error' : ''}`}
                  value={systemId}
                  onChange={(e) => {
                    setSystemId(e.target.value)
                    clearError('systemId')
                  }}
                >
                  <option value="">Selecione um sistema</option>
                  {systems.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                {errors.systemId && <span className="form-error">{errors.systemId}</span>}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cf-description">
                Descrição <span className="form-label-optional">(opcional)</span>
              </label>
              <textarea
                id="cf-description"
                className="form-input form-textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="O cenário, tom e premissa da campanha..."
                rows={4}
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                Tags <span className="form-label-optional">(opcional)</span>
              </label>
              <TagInput value={tags} onChange={setTags} />
              {errors.tags && <span className="form-error">{errors.tags}</span>}
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="cf-maxPlayers">
                  Máx. de Jogadores <span className="form-label-optional">(opcional)</span>
                </label>
                <input
                  id="cf-maxPlayers"
                  type="number"
                  className={`form-input ${errors.maxPlayers ? 'input-error' : ''}`}
                  value={maxPlayers}
                  onChange={(e) => {
                    setMaxPlayers(e.target.value)
                    clearError('maxPlayers')
                  }}
                  min={1}
                  step={1}
                  placeholder="Sem limite"
                />
                {errors.maxPlayers && <span className="form-error">{errors.maxPlayers}</span>}
              </div>

              {/* Status só na edição: toda campanha nasce ativa. */}
              {isEdit && (
                <div className="form-group">
                  <label className="form-label" htmlFor="cf-status">
                    Status
                  </label>
                  <select
                    id="cf-status"
                    className="form-input form-select"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as CampaignStatus)}
                  >
                    <option value="active">Ativa</option>
                    <option value="on_hiatus">Em Hiato</option>
                    <option value="finished">Finalizada</option>
                    <option value="archived">Arquivada</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '4rem' }}>
            <button type="submit" className="btn btn-primary" disabled={save.isPending}>
              {save.isPending ? 'Gravando Runas...' : isEdit ? 'Salvar Alterações' : 'Forjar Campanha'}
            </button>
            <Link to="/campaigns" className="btn btn-ghost">
              Cancelar
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
