import { validateSchemaFields, type RpgSystem, type SchemaField } from '@scrollforge/shared'
import type { ReactNode } from 'react'
import type { SystemAdaptation } from '../../api/types'

/** Adaptação em edição: o corpo enviado à API (a lista vai sempre inteira e substitui a anterior). */
export type Adaptation = Omit<SystemAdaptation, 'id'>
export type SchemaKey = 'creatureSchema' | 'itemSchema' | 'spellSchema'
/** Erros de `stats` por sistema: `{ systemId: { campo: mensagem } }`. */
export type AdaptationErrors = Record<string, Record<string, string>>

export const newAdaptation = (system?: Pick<RpgSystem, 'id' | 'name'>): Adaptation => ({
  systemId: system?.id ?? null,
  systemName: system?.name ?? null,
  stats: {},
  actions: [],
  specialAbilities: [],
  defenses: {},
  lootTable: [],
})

export const fromApi = (list: SystemAdaptation[]): Adaptation[] => list.map(({ id: _id, ...a }) => a)

/** RF-B04 no cliente: mesma função e mesmas mensagens do servidor (que devolveria 422 `stats.<campo>`). */
export function validateAdaptations(list: Adaptation[], systems: RpgSystem[], schemaKey: SchemaKey): AdaptationErrors {
  const out: AdaptationErrors = {}
  for (const a of list) {
    const system = systems.find((s) => s.id === a.systemId)
    if (!system) continue
    const errors = Object.entries(validateSchemaFields(system[schemaKey], a.stats))
    if (errors.length) out[system.id] = Object.fromEntries(errors.map(([k, msgs]) => [k, msgs[0] ?? '']))
  }
  return out
}

export type BodyProps = {
  adaptation: Adaptation
  schema: SchemaField[]
  errors: Record<string, string>
  update: (patch: Partial<Adaptation>) => void
}

/** Um card de adaptação: cabeçalho (sistema fixo ou seletor + remover) e o corpo do tipo de conteúdo. */
export function AdaptationCard({
  adaptation,
  systems,
  schemaKey,
  errors,
  fixed,
  takenIds = [],
  onChange,
  onRemove,
  children,
}: {
  adaptation: Adaptation
  systems: RpgSystem[]
  schemaKey: SchemaKey
  errors: AdaptationErrors
  fixed?: boolean
  takenIds?: (string | null)[]
  onChange: (next: Adaptation) => void
  onRemove?: () => void
  children: (props: BodyProps) => ReactNode
}) {
  const system = systems.find((s) => s.id === adaptation.systemId)
  // Uma adaptação por sistema (doc 06 §3): sistemas já usados somem do seletor.
  const options = systems.filter((s) => s.id === adaptation.systemId || !takenIds.includes(s.id))

  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-faint)', borderRadius: 6, padding: '1.25rem', marginBottom: '1rem' }}>
      {fixed ? (
        <div style={{ marginBottom: '1rem' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Sistema</span>
          <p style={{ margin: '0.15rem 0 0', fontWeight: 600, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
            {adaptation.systemName ?? system?.name}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '1rem' }}>
          <select
            className="form-input form-select"
            style={{ flex: 1 }}
            value={adaptation.systemId ?? ''}
            onChange={(e) => {
              // Trocar de sistema zera `stats`: o schema muda.
              const next = systems.find((s) => s.id === e.target.value)
              onChange({ ...adaptation, systemId: next?.id ?? null, systemName: next?.name ?? null, stats: {} })
            }}
          >
            <option value="">Selecione um sistema...</option>
            {options.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button type="button" className="lib-list-item-remove" onClick={onRemove} title="Remover adaptação" aria-label="Remover adaptação">
            ✕
          </button>
        </div>
      )}

      {adaptation.systemId ? (
        children({
          adaptation,
          schema: system?.[schemaKey] ?? [],
          errors: errors[adaptation.systemId] ?? {},
          update: (patch) => onChange({ ...adaptation, ...patch }),
        })
      ) : (
        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
          Selecione um sistema para configurar as mecânicas desta adaptação.
        </p>
      )}
    </div>
  )
}

type EditorProps = {
  value: Adaptation[]
  onChange: (next: Adaptation[]) => void
  systems: RpgSystem[]
  schemaKey: SchemaKey
  errors: AdaptationErrors
  librarySystemId: string | null
  children: (props: BodyProps) => ReactNode
}

/** Aba "Mecânica(s)": a adaptação do sistema da biblioteca, criada sob demanda se faltar. */
export function PrimaryAdaptation({ value, onChange, systems, librarySystemId, ...rest }: EditorProps) {
  const idx = value.findIndex((a) => a.systemId === librarySystemId)
  const system = systems.find((s) => s.id === librarySystemId)
  const adaptation = value[idx] ?? { ...newAdaptation(system), systemId: librarySystemId }
  return (
    <AdaptationCard
      {...rest}
      systems={systems}
      adaptation={adaptation}
      fixed
      onChange={(next) => onChange(idx === -1 ? [next, ...value] : value.map((a, i) => (i === idx ? next : a)))}
    />
  )
}

/** Aba "Adaptações": as adaptações para outros sistemas (todas, em biblioteca genérica). */
export function ExtraAdaptations({ value, onChange, systems, librarySystemId, noun, ...rest }: EditorProps & { noun: string }) {
  const extras = value.map((a, i) => [a, i] as const).filter(([a]) => !librarySystemId || a.systemId !== librarySystemId)
  const taken = value.map((a) => a.systemId)
  const add = () => onChange([...value, newAdaptation()])

  if (!extras.length) {
    return (
      <div style={{ textAlign: 'center', padding: '2.5rem 1.5rem', color: 'var(--text-muted)', border: '1px dashed var(--border-faint)', borderRadius: 6, marginBottom: '1rem' }}>
        <p style={{ margin: '0 0 1.25rem', fontSize: '0.875em' }}>
          {librarySystemId
            ? `Nenhuma adaptação para outros sistemas. Adicione para tornar ${noun} compatível com múltiplos sistemas.`
            : 'Sem vinculação de sistema. Adicione uma adaptação para configurar mecânicas de jogo.'}
        </p>
        <button type="button" className="btn btn-secondary" onClick={add}>
          + Adicionar Adaptação de Sistema
        </button>
      </div>
    )
  }

  return (
    <>
      {extras.map(([a, i]) => (
        <AdaptationCard
          key={i}
          {...rest}
          systems={systems}
          adaptation={a}
          takenIds={[...taken, librarySystemId]}
          onChange={(next) => onChange(value.map((x, j) => (j === i ? next : x)))}
          onRemove={() => onChange(value.filter((_, j) => j !== i))}
        />
      ))}
      <button type="button" className="btn btn-ghost" onClick={add}>
        + Adicionar Adaptação
      </button>
    </>
  )
}

/** Abas comuns a criatura/item/magia; "Mecânica" só existe em biblioteca com sistema. */
export function adaptationTabs(first: string, mechanicsLabel: string, value: Adaptation[], librarySystemId: string | null) {
  const extras = value.filter((a) => !librarySystemId || a.systemId !== librarySystemId).length
  return [
    { key: 'casca', label: first },
    ...(librarySystemId ? [{ key: 'mecanica', label: mechanicsLabel }] : []),
    { key: 'adaptacoes', label: 'Adaptações', count: extras },
  ]
}

/** Tira adaptações sem sistema (não têm mecânica a guardar) antes de enviar. */
export const adaptationsPayload = (list: Adaptation[]) => list.filter((a) => a.systemId)

/** Aba onde está o primeiro erro, para levar o usuário até ele. */
export const tabOfErrors = (errors: AdaptationErrors, librarySystemId: string | null) =>
  librarySystemId && errors[librarySystemId] ? 'mecanica' : 'adaptacoes'
