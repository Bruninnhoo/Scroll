import { validateAttributeValues, type AttributeDefinition } from '@scrollforge/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { errorMessage, fieldErrors } from '../api/client'
import { templatesApi } from '../api/endpoints'
import type { CharacterTemplate, RpgSystem } from '../api/types'
import { DiceRoller } from '../components/characters/DiceRoller'
import { LoadingScreen } from '../components/Layout'
import { GROUP_LABELS } from '../components/StatsGrid'
import { TokenEditor, type TokenValue } from '../components/TokenEditor'
import { useRpgSystems } from '../hooks/useRpgSystems'
import { useToast } from '../toast'

type Values = Record<string, unknown>
type DiceTarget = { def?: AttributeDefinition }

const clamp = (n: number, def: AttributeDefinition) =>
  Math.min(def.max ?? Infinity, Math.max(def.min ?? -Infinity, n))

const placeholder = (def: AttributeDefinition) => (def.defaultValue != null ? String(def.defaultValue) : '')

function AttrInput({
  def,
  value,
  hasError,
  onChange,
  onDice,
}: {
  def: AttributeDefinition
  value: unknown
  hasError: boolean
  onChange: (v: unknown) => void
  onDice: () => void
}) {
  const id = `attr-${def.key}`
  const cls = `form-input ${hasError ? 'input-error' : ''}`
  const text = value === undefined || value === null ? '' : String(value)

  if (def.options.length && def.behavior === 'select') {
    return (
      <select id={id} className={`${cls} form-select`} value={text} onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">Selecione...</option>
        {def.options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    )
  }

  if (def.options.length && def.behavior === 'combobox') {
    return (
      <>
        <input
          id={id}
          className={cls}
          value={text}
          onChange={(e) => onChange(e.target.value || undefined)}
          list={`dl-${def.key}`}
          placeholder={placeholder(def)}
          autoComplete="off"
        />
        <datalist id={`dl-${def.key}`}>
          {def.options.map((opt) => (
            <option key={opt} value={opt} />
          ))}
        </datalist>
      </>
    )
  }

  if (def.inputType === 'integer') {
    return (
      <div className="attr-input-row">
        <input
          id={id}
          type="number"
          className={cls}
          value={text}
          // Vazio vira `undefined` (fora do JSON), não '' — o servidor espera número ou ausência.
          onChange={(e) => onChange(e.target.value === '' ? undefined : Math.trunc(Number(e.target.value)))}
          onBlur={() => typeof value === 'number' && onChange(clamp(value, def))}
          min={def.min ?? undefined}
          max={def.max ?? undefined}
          placeholder={placeholder(def)}
        />
        {def.rollable && (
          <button type="button" className="attr-dice-btn" title="Rolar dado" onClick={onDice}>
            ⚄
          </button>
        )}
      </div>
    )
  }

  return (
    <input
      id={id}
      className={cls}
      value={text}
      onChange={(e) => onChange(e.target.value || undefined)}
      placeholder={placeholder(def)}
    />
  )
}

export function CharacterForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const systems = useRpgSystems()
  const template = useQuery({
    queryKey: ['template', id],
    queryFn: () => templatesApi.get(id!),
    enabled: Boolean(id),
  })

  const loadError = systems.error ?? template.error
  useEffect(() => {
    if (!loadError) return
    toast.error('Erro', errorMessage(loadError))
    navigate('/characters', { replace: true })
  }, [loadError, toast, navigate])

  if (!systems.data || (id && !template.data)) return <LoadingScreen label="Preparando o grimório..." />
  // Montado só com os dados prontos: o estado inicial do formulário sai direto deles.
  return <CharacterFormBody key={id ?? 'new'} systems={systems.data} template={template.data} />
}

function CharacterFormBody({ systems, template }: { systems: RpgSystem[]; template?: CharacterTemplate }) {
  const isEdit = Boolean(template)
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()

  const [name, setName] = useState(template?.name ?? '')
  const [systemId, setSystemId] = useState(template?.systemId ?? systems[0]?.id ?? '')
  const [token, setToken] = useState<TokenValue>(template?.token ?? {})
  const [backstory, setBackstory] = useState(template?.backstory ?? '')
  const [notes, setNotes] = useState(template?.notes ?? '')
  const [values, setValues] = useState<Values>(template?.attributeValues ?? {})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [attrErrors, setAttrErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState('')
  const [dice, setDice] = useState<DiceTarget | null>(null)

  const definitions = [...(systems.find((s) => s.id === systemId)?.attributeDefinitions ?? [])].sort(
    (a, b) => a.position - b.position,
  )

  const setAttr = (key: string, v: unknown) => {
    setValues((prev) => ({ ...prev, [key]: v }))
    setAttrErrors(({ [key]: _, ...rest }) => rest)
  }

  // RF-F04: trocar o sistema descarta os valores do anterior.
  const changeSystem = (next: string) => {
    setSystemId(next)
    setValues({})
    setAttrErrors({})
    setErrors(({ systemId: _, ...rest }) => rest)
  }

  const save = useMutation({
    mutationFn: () => {
      // URLs são só de leitura (C18): o corpo leva apenas as chaves do token.
      const { imageUrl: _i, thumbnailUrl: _t, ...tokenKeys } = token
      const body = {
        name: name.trim(),
        systemId,
        token: tokenKeys,
        // null limpa no PATCH (antes `undefined` deixava o texto antigo).
        backstory: backstory || null,
        notes: notes || null,
        attributeValues: values,
        // Sem `portraitKey`: a API usa a imagem do token como retrato (doc 05 §1.3, retrato perdido).
      }
      return template ? templatesApi.update(template.id, body) : templatesApi.create(body)
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(['template', saved.id], saved)
      void queryClient.invalidateQueries({ queryKey: ['templates'] })
      if (isEdit) toast.success('Ficha Atualizada', 'As runas foram gravadas com sucesso.')
      else toast.success('Ficha Criada', 'Seu herói foi forjado com sucesso!')
      navigate('/characters')
    },
    onError: (err) => {
      const byField = fieldErrors(err)
      const attrKeys = new Set(definitions.map((d) => d.key))
      setErrors(Object.fromEntries(Object.entries(byField).filter(([k]) => !attrKeys.has(k))))
      setAttrErrors(Object.fromEntries(Object.entries(byField).filter(([k]) => attrKeys.has(k))))
      setServerError(errorMessage(err))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setServerError('')
    // Mesmas regras e mensagens do servidor (CharacterTemplateInput + validateAttributeValues).
    const top: Record<string, string> = {}
    if (!name.trim()) top.name = 'Nome é obrigatório'
    if (!systemId) top.systemId = 'Sistema é obrigatório'
    const attrs = Object.fromEntries(
      Object.entries(validateAttributeValues(definitions, values)).map(([k, msgs]) => [k, msgs[0] ?? '']),
    )
    setErrors(top)
    setAttrErrors(attrs)

    const first = Object.keys(top)[0]
    const firstAttr = Object.keys(attrs)[0]
    if (first || firstAttr) {
      const elId = first ? `cf-${first}` : `attr-${firstAttr}`
      document.getElementById(elId)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    save.mutate()
  }

  const groups = (Object.keys(GROUP_LABELS) as AttributeDefinition['group'][])
    .map((group) => ({ group, defs: definitions.filter((d) => d.group === group) }))
    .filter((g) => g.defs.length)

  return (
    <div className="chars-page">
      <div className="container">
        <div className="chars-header">
          <div>
            <p className="chars-overline">{isEdit ? 'Editar Ficha' : 'Nova Ficha'}</p>
            <h1 className="chars-title">{isEdit ? 'Atualizar Personagem' : 'Forjar Personagem'}</h1>
          </div>
          <Link to="/characters" className="btn btn-ghost">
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
            <div className="char-form-section-title">Identificação da Ficha</div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="cf-name">
                  Nome da Ficha <span className="attr-required">*</span>
                </label>
                <input
                  id="cf-name"
                  className={`form-input ${errors.name ? 'input-error' : ''}`}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    setErrors(({ name: _, ...rest }) => rest)
                  }}
                  placeholder="Ex: Thorin Escudo de Carvalho"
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
                  onChange={(e) => changeSystem(e.target.value)}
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
              <label className="form-label">
                Token do Personagem <span className="form-label-optional">(opcional)</span>
              </label>
              <TokenEditor value={token} onChange={setToken} />
            </div>
          </div>

          {groups.map(({ group, defs }) => (
            <div key={group} className="char-form-section">
              <div className="char-form-section-header">
                <div className="char-form-section-title">{GROUP_LABELS[group]}</div>
                {group === 'ability_scores' && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDice({})}>
                    ⚄ Rolar Dados
                  </button>
                )}
              </div>
              <div className={`char-attr-grid ${group === 'ability_scores' ? 'six-col' : 'four-col'}`}>
                {defs.map((def) => (
                  <div key={def.key} className="form-group">
                    <label className="form-label" htmlFor={`attr-${def.key}`}>
                      {def.label}
                      {def.required && <span className="attr-required"> *</span>}
                    </label>
                    <AttrInput
                      def={def}
                      value={values[def.key]}
                      hasError={Boolean(attrErrors[def.key])}
                      onChange={(v) => setAttr(def.key, v)}
                      onDice={() => setDice({ def })}
                    />
                    {attrErrors[def.key] && <span className="form-error">{attrErrors[def.key]}</span>}
                  </div>
                ))}
              </div>
            </div>
          ))}

          <div className="char-form-section">
            <div className="char-form-section-title">História & Anotações</div>
            <div className="form-group">
              <label className="form-label" htmlFor="cf-backstory">
                Backstory <span className="form-label-optional">(opcional)</span>
              </label>
              <textarea
                id="cf-backstory"
                className="form-input form-textarea"
                value={backstory}
                onChange={(e) => setBackstory(e.target.value)}
                placeholder="A história e origem do personagem..."
                rows={5}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="cf-notes">
                Anotações <span className="form-label-optional">(opcional)</span>
              </label>
              <textarea
                id="cf-notes"
                className="form-input form-textarea"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notas de jogo, lembretes..."
                rows={3}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '4rem' }}>
            <button type="submit" className="btn btn-primary" disabled={save.isPending}>
              {save.isPending ? 'Gravando Runas...' : isEdit ? 'Salvar Alterações' : 'Forjar Personagem'}
            </button>
            <Link to="/characters" className="btn btn-ghost">
              Cancelar
            </Link>
          </div>
        </form>
      </div>

      {dice && (
        <DiceRoller
          label={dice.def?.label}
          // Avulso (botão do grupo) não preenche nada; pelo ⚄ do campo, preenche já limitado a min/max.
          onUse={dice.def ? (total) => dice.def && setAttr(dice.def.key, clamp(total, dice.def)) : undefined}
          onClose={() => setDice(null)}
        />
      )}
    </div>
  )
}
