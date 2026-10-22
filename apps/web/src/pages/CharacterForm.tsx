import { validateAttributeValues, type AttributeDefinition } from '@scrollforge/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { errorMessage, fieldErrors } from '../api/client'
import { templatesApi } from '../api/endpoints'
import type { CharacterTemplate, RpgSystem } from '../api/types'
import { AbilityTray, useAbilityPool } from '../components/characters/AbilityTray'
import { DiceRoller } from '../components/characters/DiceRoller'
import { SheetPlate, SheetText, SheetTile } from '../components/characters/SheetPlate'
import { IconD20 } from '../components/Icons'
import { LoadingScreen } from '../components/Layout'
import { GROUP_LABELS } from '../components/StatsGrid'
import { TokenEditor, type TokenValue } from '../components/TokenEditor'
import { useRpgSystems } from '../hooks/useRpgSystems'
import { useToast } from '../toast'

type Values = Record<string, unknown>

const clamp = (n: number, def: AttributeDefinition) =>
  Math.min(def.max ?? Infinity, Math.max(def.min ?? -Infinity, n))

const placeholder = (def: AttributeDefinition) => (def.defaultValue != null ? String(def.defaultValue) : '')

/** Campo dos atributos básicos (lateral da prancha). */
function AttrInput({
  def,
  value,
  hasError,
  onChange,
}: {
  def: AttributeDefinition
  value: unknown
  hasError: boolean
  onChange: (v: unknown) => void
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
  const [dice, setDice] = useState<AttributeDefinition | null>(null)
  const [popped, setPopped] = useState<string | null>(null)

  const definitions = [...(systems.find((s) => s.id === systemId)?.attributeDefinitions ?? [])].sort(
    (a, b) => a.position - b.position,
  )
  // O nome é um só: o campo do título também alimenta o atributo `name` do sistema, se existir.
  const hasNameAttr = definitions.some((d) => d.key === 'name')
  const basics = definitions.filter((d) => d.group === 'basic' && d.key !== 'name')
  const abilities = definitions.filter((d) => d.group === 'ability_scores')
  const combat = definitions.filter((d) => d.group === 'combat')
  const pool = useAbilityPool(abilities.length)

  const allValues = () => (hasNameAttr ? { ...values, name: name.trim() } : values)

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

  const assignFromPool = (def: AttributeDefinition) => {
    if (pool.selected == null || !pool.current) return
    setAttr(def.key, clamp(pool.current.total, def))
    pool.consume(pool.selected)
    setPopped(def.key)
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
        attributeValues: allValues(),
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
      Object.entries(validateAttributeValues(definitions, allValues())).map(([k, msgs]) => [k, msgs[0] ?? '']),
    )
    // O atributo `name` é o próprio campo do título.
    if (attrs.name) {
      top.name ||= attrs.name
      delete attrs.name
    }
    setErrors(top)
    setAttrErrors(attrs)

    const first = Object.keys(top)[0]
    const firstAttr = Object.keys(attrs)[0]
    if (first || firstAttr) {
      const el = document.getElementById(first ? `cf-${first}` : `attr-${firstAttr}`)
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el?.focus()
      return
    }
    save.mutate()
  }

  const numberTile = (def: AttributeDefinition, big: boolean) => {
    const v = values[def.key]
    const text = v === undefined || v === null ? '' : String(v)
    return (
      <SheetTile
        key={def.key}
        label={def.label}
        error={attrErrors[def.key]}
        pop={popped === def.key}
        onPopEnd={() => setPopped(null)}
      >
        <input
          id={`attr-${def.key}`}
          type="number"
          className={`sheet-tile-input${big ? '' : ' is-small'}`}
          aria-label={def.label}
          value={text}
          onChange={(e) => setAttr(def.key, e.target.value === '' ? undefined : Math.trunc(Number(e.target.value)))}
          onBlur={() => typeof v === 'number' && setAttr(def.key, clamp(v, def))}
          min={def.min ?? undefined}
          max={def.max ?? undefined}
          placeholder={placeholder(def) || '—'}
        />
        {/* Combate rolável (PV) usa o rolador por campo; os atributos vêm da bandeja. */}
        {def.rollable && def.group !== 'ability_scores' && (
          <button type="button" className="sheet-tile-dice" aria-label={`Rolar ${def.label}`} onClick={() => setDice(def)}>
            <IconD20 />
          </button>
        )}
        {def.group === 'ability_scores' && pool.current && (
          <button
            type="button"
            className="sheet-tile-target"
            data-value={pool.current.total}
            aria-label={`Atribuir ${pool.current.total} a ${def.label}`}
            onClick={() => assignFromPool(def)}
          />
        )}
      </SheetTile>
    )
  }

  const groups = [
    { title: GROUP_LABELS.ability_scores, cols: 6 as const, tiles: abilities.map((d) => numberTile(d, true)) },
    { title: GROUP_LABELS.combat, cols: 4 as const, tiles: combat.map((d) => numberTile(d, false)) },
  ].filter((g) => g.tiles.length)

  return (
    <div className="sheet-page">
      <div className="container">
        <form id="sheet-form" onSubmit={submit} noValidate>
          <div className="sheet-bar">
            <h1 className="sheet-bar-title">{isEdit ? 'Atualizar Personagem' : 'Forjar Personagem'}</h1>
            <div className="sheet-bar-actions">
              <Link to="/characters" className="btn btn-ghost btn-sm">
                Cancelar
              </Link>
              <button type="submit" className="btn btn-primary btn-sm" disabled={save.isPending}>
                {save.isPending ? 'Gravando Runas...' : isEdit ? 'Salvar Alterações' : 'Forjar Personagem'}
              </button>
            </div>
          </div>

          {serverError && (
            <div className="auth-error" style={{ marginBottom: '1rem' }}>
              {serverError}
            </div>
          )}

          <SheetPlate
            className="sheet-plate-form"
            side={
              <>
                <TokenEditor value={token} onChange={setToken} />
                <div className="sheet-field">
                  <label className="form-label" htmlFor="cf-name">
                    Nome <span className="attr-required">*</span>
                  </label>
                  <input
                    id="cf-name"
                    className={`form-input sheet-name-input ${errors.name ? 'input-error' : ''}`}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value)
                      setErrors(({ name: _, ...rest }) => rest)
                    }}
                    placeholder="Ex: Thorin Escudo de Carvalho"
                  />
                  {errors.name && <span className="form-error">{errors.name}</span>}
                </div>
                <div className="sheet-field">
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
                {basics.map((def) => (
                  <div key={def.key} className="sheet-field">
                    <label className="form-label" htmlFor={`attr-${def.key}`}>
                      {def.label}
                      {def.required && <span className="attr-required"> *</span>}
                    </label>
                    <AttrInput
                      def={def}
                      value={values[def.key]}
                      hasError={Boolean(attrErrors[def.key])}
                      onChange={(v) => setAttr(def.key, v)}
                    />
                    {attrErrors[def.key] && <span className="form-error">{attrErrors[def.key]}</span>}
                  </div>
                ))}
              </>
            }
            tray={abilities.length > 0 ? <AbilityTray pool={pool} /> : undefined}
            groups={groups}
            texts={
              <>
                <SheetText title="História">
                  <textarea
                    id="cf-backstory"
                    className="form-input"
                    aria-label="História"
                    value={backstory}
                    onChange={(e) => setBackstory(e.target.value)}
                    placeholder="A história e origem do personagem..."
                  />
                </SheetText>
                <SheetText title="Anotações">
                  <textarea
                    id="cf-notes"
                    className="form-input"
                    aria-label="Anotações"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Notas de jogo, lembretes..."
                  />
                </SheetText>
              </>
            }
          />
        </form>
      </div>

      {dice && (
        <DiceRoller
          label={dice.label}
          onUse={(total) => setAttr(dice.key, clamp(total, dice))}
          onClose={() => setDice(null)}
        />
      )}
    </div>
  )
}
