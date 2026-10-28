import { IconClose, IconPlus } from '../Icons'

/** `stats` livre para sistemas sem schema (o servidor não valida nesse caso — RF-B04). */
export function KeyValueEditor({
  value,
  onChange,
  placeholder = 'chave',
}: {
  value: Record<string, unknown>
  onChange: (next: Record<string, unknown>) => void
  placeholder?: string
}) {
  // Renomear preserva a ordem das linhas.
  const rename = (oldKey: string, newKey: string) =>
    onChange(Object.fromEntries(Object.entries(value).map(([k, v]) => [k === oldKey ? newKey : k, v])))
  const remove = (key: string) => onChange(Object.fromEntries(Object.entries(value).filter(([k]) => k !== key)))

  return (
    <div className="lib-kv-editor">
      {Object.keys(value).length === 0 && (
        <p className="lib-adapt-hint">Este sistema não tem campos definidos. Registre as mecânicas como pares de chave e valor.</p>
      )}
      {Object.entries(value).map(([k, v], i) => (
        <div key={i} className="lib-kv-editor-row">
          <input
            className="form-input"
            value={k}
            onChange={(e) => rename(k, e.target.value)}
            placeholder={placeholder}
            aria-label="Chave"
          />
          <input
            className="form-input"
            value={typeof v === 'string' || typeof v === 'number' ? v : ''}
            onChange={(e) => onChange({ ...value, [k]: e.target.value })}
            placeholder="valor"
            aria-label="Valor"
          />
          <button type="button" className="lib-icon-btn" aria-label="Remover campo" onClick={() => remove(k)}>
            <IconClose />
          </button>
        </div>
      ))}
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange({ ...value, '': '' })}>
        <IconPlus /> Adicionar campo
      </button>
    </div>
  )
}
