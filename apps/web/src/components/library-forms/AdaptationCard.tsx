import { validateSchemaFields, type RpgSystem, type SchemaField } from '@scrollforge/shared'
import type { ReactNode } from 'react'
import type { SystemAdaptation } from '../../api/types'
import { IconClose, IconPlus } from '../Icons'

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

/** Uma adaptação: faixa com hairline, cabeçalho (sistema fixo ou seletor + remover) e o corpo do tipo de conteúdo. */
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
    <section className="lib-adapt">
      {fixed ? (
        <div className="lib-adapt-head">
          <span className="lib-adapt-title">Mecânicas</span>
          <span className="lib-adapt-system">{adaptation.systemName ?? system?.name}</span>
        </div>
      ) : (
        <div className="lib-adapt-head">
          <select
            className="form-input form-select"
            aria-label="Sistema da adaptação"
            value={adaptation.systemId ?? ''}
            onChange={(e) => {
              // Trocar de sistema zera `stats`: o schema muda.
              const next = systems.find((s) => s.id === e.target.value)
              onChange({ ...adaptation, systemId: next?.id ?? null, systemName: next?.name ?? null, stats: {} })
            }}
          >
            <option value="">Selecione um sistema</option>
            {options.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button type="button" className="lib-icon-btn" onClick={onRemove} title="Remover adaptação" aria-label="Remover adaptação">
            <IconClose />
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
        <p className="lib-adapt-hint">Escolha um sistema para preencher as mecânicas desta adaptação.</p>
      )}
    </section>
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
      <div className="lib-adapt-empty">
        <p>
          {librarySystemId
            ? `Nenhuma adaptação para outros sistemas. Adicione uma para tornar ${noun} compatível com mais de um sistema.`
            : 'Esta biblioteca é genérica. Adicione uma adaptação para registrar as mecânicas de um sistema.'}
        </p>
        <button type="button" className="btn btn-secondary" onClick={add}>
          <IconPlus /> Adicionar adaptação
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
      <button type="button" className="btn btn-ghost btn-sm lib-adapt-add" onClick={add}>
        <IconPlus /> Adicionar adaptação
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
