import type { CampaignStatus } from '@scrollforge/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { errorMessage, fieldErrors } from '../api/client'
import { campaignsApi, uploadImage } from '../api/endpoints'
import type { Campaign, RpgSystem } from '../api/types'
import { CampaignCard, STATUS_LABEL } from '../components/campaign/CampaignCard'
import { IconImage, IconTrash } from '../components/Icons'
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

  if (!systems.data || (id && !campaign.data)) return <LoadingScreen label="Carregando campanha…" />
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
  const [dragging, setDragging] = useState(false)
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

  const back = campaign ? `/campaigns/${campaign.id}` : '/campaigns'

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
      toast.success(isEdit ? 'Campanha atualizada' : 'Campanha criada', isEdit ? 'As alterações foram salvas.' : `"${saved.name}" está pronta para receber jogadores.`)
      navigate(`/campaigns/${saved.id}`)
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

  const preview = {
    name: name.trim(),
    coverImageUrl: coverPreview || null,
    systemName: systems.find((s) => s.id === systemId)?.name ?? null,
    tags,
    status,
    isOwner: true,
    memberCount: campaign?.memberCount ?? 0,
    maxPlayers: maxPlayers === '' ? null : Number(maxPlayers),
  }

  return (
    <div className="chars-page">
      <div className="container">
        <div className="chars-header">
          <div>
            <h1 className="chars-title">{isEdit ? 'Editar campanha' : 'Nova campanha'}</h1>
            <p className="camp-form-lead">
              {isEdit ? 'Mude o que precisar. Os jogadores veem as alterações na hora.' : 'Dê um nome, escolha o sistema e convide a mesa pelo código gerado em seguida.'}
            </p>
          </div>
          <Link to={back} className="btn btn-ghost">
            Cancelar
          </Link>
        </div>

        {serverError && (
          <div className="auth-error" role="alert" style={{ marginBottom: '1.5rem' }}>
            {serverError}
          </div>
        )}

        <form onSubmit={submit} noValidate className="camp-form">
          <div className="camp-form-main">
            <section className="char-form-section">
              <h2 className="char-form-section-title">Capa</h2>
              {coverPreview ? (
                <div className="camp-cover-preview">
                  <img src={coverPreview} alt="Capa da campanha" />
                  <div className="camp-cover-preview-actions">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
                      <IconImage /> Trocar
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={removeCover}>
                      <IconTrash /> Remover
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={`camp-cover-drop${dragging ? ' dragging' : ''}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => fileRef.current?.click()}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDragging(true)
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setDragging(false)
                    pickCover(e.dataTransfer.files[0])
                  }}
                >
                  <span className="camp-cover-drop-icon">
                    <IconImage />
                  </span>
                  <span className="camp-cover-drop-hint">Arraste uma imagem ou clique para escolher</span>
                  <span className="camp-cover-drop-sub">PNG, JPG, WEBP ou GIF até 10 MB. Proporção 16:9 fica melhor.</span>
                </div>
              )}
              <input
                ref={fileRef}
                type="file"
                accept={IMAGE_TYPES}
                hidden
                onChange={(e) => {
                  pickCover(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </section>

            <section className="char-form-section">
              <h2 className="char-form-section-title">Campanha</h2>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="cf-name">
                    Nome <span className="attr-required">*</span>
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
                    maxLength={120}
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
                  {isEdit && <span className="form-hint">As fichas da campanha seguem este sistema.</span>}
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
                  placeholder="Cenário, tom e premissa. Os jogadores leem isto na página da campanha."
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
            </section>

            <section className="char-form-section">
              <h2 className="char-form-section-title">Mesa</h2>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="cf-maxPlayers">
                    Máximo de jogadores <span className="form-label-optional">(opcional)</span>
                  </label>
                  <input
                    id="cf-maxPlayers"
                    type="number"
                    inputMode="numeric"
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
                {isEdit ? (
                  <div className="form-group">
                    <label className="form-label" htmlFor="cf-status">
                      Status
                    </label>
                    <select id="cf-status" className="form-input form-select" value={status} onChange={(e) => setStatus(e.target.value as CampaignStatus)}>
                      {(Object.keys(STATUS_LABEL) as CampaignStatus[]).map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                    <span className="form-hint">
                      {status === 'on_hiatus' ? 'Em hiato não cria sessões novas.' : status === 'active' ? 'Ativa aceita jogadores e sessões.' : 'Finalizada e arquivada ficam somente leitura.'}
                    </span>
                  </div>
                ) : (
                  <div className="form-group">
                    <span className="form-label">Convite</span>
                    <p className="form-hint camp-form-invite-hint">O código de convite de 8 caracteres é gerado ao criar e aparece na página da campanha.</p>
                  </div>
                )}
              </div>
            </section>

            <div className="camp-form-actions">
              <button type="submit" className="btn btn-primary btn-lg" disabled={save.isPending}>
                {save.isPending ? 'Salvando…' : isEdit ? 'Salvar alterações' : 'Criar campanha'}
              </button>
              <Link to={back} className="btn btn-ghost btn-lg">
                Cancelar
              </Link>
            </div>
          </div>

          <aside className="camp-form-aside" aria-label="Pré-visualização">
            <p className="camp-form-aside-label">Como vai aparecer na lista</p>
            <CampaignCard c={preview} />
          </aside>
        </form>
      </div>
    </div>
  )
}
