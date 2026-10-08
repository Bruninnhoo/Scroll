import type { SchemaField } from '@scrollforge/shared'
import { useId } from 'react'
import { TagInput } from '../TagInput'
import { KeyValueEditor } from './KeyValueEditor'

type Values = Record<string, unknown>

const WIDE = new Set(['text', 'multi_select', 'array'])
const asText = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? v : '')
const asList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/**
 * Um campo de `creatureSchema`/`itemSchema`/`spellSchema` (doc 05 §3: antes havia três cópias).
 * Números saem como `number` — `validateSchemaFields` (cliente e servidor) recusa string numérica.
 */
function Field({ field, value, onChange, error }: { field: SchemaField; value: unknown; onChange: (v: unknown) => void; error?: string }) {
  const { label, inputType, required, options = [], min, max, hint } = field
  const id = useId()
  const mark = required && <span style={{ color: 'var(--color-danger)', marginLeft: '0.2rem' }}>*</span>
  const foot = (
    <>
      {hint && <span className="form-hint">{hint}</span>}
      {error && <span className="form-error">{error}</span>}
    </>
  )

  if (inputType === 'boolean') {
    return (
      <div className="form-group">
        <label className="lib-checkbox-label">
          <input type="checkbox" className="lib-checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
          {label}
          {mark}
        </label>
        {foot}
      </div>
    )
  }

  let input
  if (inputType === 'select') {
    input = (
      <select id={id} className="form-input form-select" value={asText(value)} required={required} onChange={(e) => onChange(e.target.value)}>
        <option value="">Selecione...</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    )
  } else if (inputType === 'multi_select') {
    const selected = asList(value)
    input = (
      <div className="lib-checkbox-group">
        {options.map((o) => (
          <label key={o} className="lib-checkbox-label">
            <input
              type="checkbox"
              className="lib-checkbox"
              checked={selected.includes(o)}
              onChange={() => onChange(selected.includes(o) ? selected.filter((x) => x !== o) : [...selected, o])}
            />
            {o}
          </label>
        ))}
      </div>
    )
  } else if (inputType === 'array') {
    input = <TagInput value={asList(value)} onChange={onChange} placeholder="Digite e pressione Enter" />
  } else if (inputType === 'text') {
    input = (
      <textarea id={id} className="form-input" rows={3} required={required} value={asText(value)} placeholder={label} onChange={(e) => onChange(e.target.value)} />
    )
  } else {
    const numeric = inputType === 'integer' || inputType === 'float'
    input = (
      <input
        id={id}
        className="form-input"
        type={numeric ? 'number' : 'text'}
        step={inputType === 'float' ? 'any' : undefined}
        min={min}
        max={max}
        required={required}
        value={asText(value)}
        placeholder={label}
        onChange={(e) => onChange(numeric ? (e.target.value === '' ? undefined : Number(e.target.value)) : e.target.value)}
      />
    )
  }

  return (
    <div className="form-group" style={WIDE.has(inputType) ? { gridColumn: '1 / -1' } : undefined}>
      <label className="form-label" htmlFor={id}>
        {label}
        {mark}
      </label>
      {input}
      {foot}
    </div>
  )
}

/** Grade de campos do schema; sem schema, cai no editor livre de chave/valor. */
export function SchemaFields({
  fields,
  values,
  onChange,
  errors = {},
  className = 'lib-form-grid-2',
}: {
  fields: SchemaField[]
  values: Values
  onChange: (next: Values) => void
  errors?: Record<string, string>
  className?: string
}) {
  if (!fields.length) return <KeyValueEditor value={values} onChange={onChange} />
  return (
    <div className={className}>
      {fields.map((f) => (
        <Field key={f.key} field={f} value={values[f.key]} error={errors[f.key]} onChange={(v) => onChange({ ...values, [f.key]: v })} />
      ))}
    </div>
  )
}
