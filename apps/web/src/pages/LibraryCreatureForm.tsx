import { CreatureActionType } from '@scrollforge/shared'
import { useId, useState, type ReactNode } from 'react'
import { IconClose, IconImage, IconPlus } from '../components/Icons'
import { LoadingScreen } from '../components/Layout'
import { TagInput } from '../components/TagInput'
import { TokenEditor, type TokenValue } from '../components/TokenEditor'
import {
  ExtraAdaptations,
  PrimaryAdaptation,
  adaptationTabs,
  adaptationsPayload,
  fromApi,
  newAdaptation,
  tabOfErrors,
  validateAdaptations,
  type AdaptationErrors,
  type BodyProps,
} from '../components/library-forms/AdaptationCard'
import { ContentFormShell, useContentForm, type ContentFormCtx } from '../components/library-forms/ContentForm'
import { DropEmpty, ImageField, resolveImageKey } from '../components/library-forms/ImageField'
import { SchemaFields } from '../components/library-forms/SchemaFields'
import { useToast } from '../toast'

const DAMAGE_TYPES = ['acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder']
const CONDITIONS = ['blinded', 'charmed', 'deafened', 'frightened', 'grappled', 'incapacitated', 'invisible', 'paralyzed', 'petrified', 'poisoned', 'prone', 'restrained', 'stunned', 'unconscious', 'exhaustion']
// Chaves internas em camelCase (C6); `dropChance` numérico corrige o `drop_chance` × `chance` do doc 05 §1.1.
const DEFENSES = [
  { key: 'immunities', label: 'Imunidades a dano', options: DAMAGE_TYPES },
  { key: 'resistances', label: 'Resistências', options: DAMAGE_TYPES },
  { key: 'vulnerabilities', label: 'Vulnerabilidades', options: DAMAGE_TYPES },
  { key: 'conditionImmunities', label: 'Imunidades a condições', options: CONDITIONS },
]
const SUB_TABS = [
  { key: 'stats', label: 'Atributos' },
  { key: 'actions', label: 'Ações' },
  { key: 'abilities', label: 'Habilidades' },
  { key: 'defenses', label: 'Defesas' },
  { key: 'loot', label: 'Loot' },
] as const

type Row = Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/** Lista numerada (ações, habilidades, loot): faixas com hairline, remover e adicionar. */
function RowList({ rows, onChange, noun, addLabel, empty, render }: {
  rows: Row[]
  onChange: (rows: Row[]) => void
  noun: string
  addLabel: string
  empty: Row
  render: (row: Row, set: (key: string, value: unknown) => void) => ReactNode
}) {
  return (
    <div className="lib-rowlist">
      {rows.length === 0 && <p className="lib-adapt-hint">Nenhum registro ainda.</p>}
      {rows.map((row, i) => (
        <div key={i} className="lib-rowlist-item">
          <div className="lib-rowlist-head">
            <span className="lib-rowlist-label">{noun} {i + 1}</span>
            <button type="button" className="lib-icon-btn" aria-label={`Remover ${noun} ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}>
              <IconClose />
            </button>
          </div>
          <div className="lib-form-grid-2">
            {render(row, (key, value) => onChange(rows.map((r, j) => (j === i ? { ...r, [key]: value } : r))))}
          </div>
        </div>
      ))}
      <div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange([...rows, { ...empty }])}>
          <IconPlus /> {addLabel}
        </button>
      </div>
    </div>
  )
}

/** Campo de linha de ação/habilidade/loot: texto, textarea (`rows`) ou select (`options`). */
function Text({ label, value, onChange, placeholder, rows, wide, type, options, blank }: {
  label: string
  value: unknown
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
  wide?: boolean
  type?: string
  options?: readonly string[]
  blank?: string
}) {
  const id = useId()
  const common = { id, className: 'form-input', value: str(value), onChange: (e: { target: { value: string } }) => onChange(e.target.value) }
  return (
    <div className={`form-group${wide ? ' lib-form-span-2' : ''}`}>
      <label className="form-label" htmlFor={id}>{label}</label>
      {options ? (
        <select {...common} className="form-input form-select">
          {blank !== undefined && <option value="">{blank}</option>}
          {options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : rows ? (
        <textarea {...common} rows={rows} placeholder={placeholder} />
      ) : (
        <input {...common} type={type} min={0} max={100} placeholder={placeholder} />
      )}
    </div>
  )
}

/** Corpo da adaptação de criatura: stats do `creatureSchema` + ações, habilidades, defesas e loot (livres). */
function CreatureMechanics({ adaptation: a, schema, errors, update }: BodyProps) {
  const [sub, setSub] = useState<(typeof SUB_TABS)[number]['key']>('stats')
  const toggleDefense = (key: string, opt: string, on: boolean) => {
    const current = list(a.defenses[key])
    update({ defenses: { ...a.defenses, [key]: on ? [...current, opt] : current.filter((x) => x !== opt) } })
  }
  const count: Record<string, number> = {
    actions: a.actions.length,
    abilities: a.specialAbilities.length,
    loot: a.lootTable.length,
    defenses: Object.values(a.defenses).reduce<number>((n, v) => n + list(v).length, 0),
  }

  return (
    <>
      <div className="tabs lib-subtabs" role="tablist" aria-label="Seção da mecânica">
        {SUB_TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={sub === t.key} className="tab" onClick={() => setSub(t.key)}>
            {t.label}
            {!!count[t.key] && <span className="lib-tab-count">{count[t.key]}</span>}
          </button>
        ))}
      </div>

      {sub === 'stats' && (
        <SchemaFields fields={schema} values={a.stats} errors={errors} onChange={(stats) => update({ stats })} className="lib-form-grid-3" />
      )}

      {sub === 'actions' && (
        <RowList
          rows={a.actions}
          onChange={(actions) => update({ actions })}
          noun="Ação"
          addLabel="Adicionar ação"
          empty={{ name: '', description: '', type: 'attack', damage: '', damageType: '', recharge: '' }}
          render={(r, set) => (
            <>
              <Text label="Nome" value={r.name} onChange={(v) => set('name', v)} placeholder="Garras" />
              <Text label="Tipo" value={r.type} onChange={(v) => set('type', v)} options={CreatureActionType.options} />
              <Text label="Descrição" value={r.description} onChange={(v) => set('description', v)} placeholder="O que a ação faz em jogo" rows={2} wide />
              <Text label="Dano" value={r.damage} onChange={(v) => set('damage', v)} placeholder="2d6+3" />
              <Text label="Tipo de dano" value={r.damageType} onChange={(v) => set('damageType', v)} options={DAMAGE_TYPES} blank="Nenhum" />
              <Text label="Recarga" value={r.recharge} onChange={(v) => set('recharge', v)} placeholder="5-6" />
            </>
          )}
        />
      )}

      {sub === 'abilities' && (
        <RowList
          rows={a.specialAbilities}
          onChange={(specialAbilities) => update({ specialAbilities })}
          noun="Habilidade"
          addLabel="Adicionar habilidade"
          empty={{ name: '', description: '' }}
          render={(r, set) => (
            <>
              <Text label="Nome" value={r.name} onChange={(v) => set('name', v)} placeholder="Regeneração" />
              <Text label="Descrição" value={r.description} onChange={(v) => set('description', v)} placeholder="Como a habilidade funciona" rows={3} wide />
            </>
          )}
        />
      )}

      {sub === 'defenses' && (
        <div className="lib-form-section">
          {DEFENSES.map(({ key, label, options }) => (
            <div className="form-group" key={key}>
              <span className="form-label">{label}</span>
              <div className="lib-checkbox-group">
                {options.map((opt) => (
                  <label key={opt} className="lib-checkbox-label">
                    <input type="checkbox" className="lib-checkbox" checked={list(a.defenses[key]).includes(opt)} onChange={(e) => toggleDefense(key, opt, e.target.checked)} />
                    {opt}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {sub === 'loot' && (
        <RowList
          rows={a.lootTable}
          onChange={(lootTable) => update({ lootTable })}
          noun="Item"
          addLabel="Adicionar item ao loot"
          empty={{ name: '', dropChance: null }}
          render={(r, set) => (
            <>
              <Text label="Nome do item" value={r.name} onChange={(v) => set('name', v)} placeholder="Espada longa" />
              <Text label="Chance de drop (%)" type="number" value={r.dropChance} onChange={(v) => set('dropChance', v === '' ? null : Number(v))} placeholder="25" />
            </>
          )}
        />
      )}
    </>
  )
}

export function LibraryCreatureForm() {
  const ctx = useContentForm('creature')
  if (ctx.loading) return <LoadingScreen label="Carregando..." />
  return <CreatureForm ctx={ctx} />
}

function CreatureForm({ ctx }: { ctx: ContentFormCtx<'creature'> }) {
  const toast = useToast()
  const { content: c, systems, librarySystemId } = ctx
  const [tab, setTab] = useState('casca')
  const [errors, setErrors] = useState<AdaptationErrors>({})
  const [art, setArt] = useState({ file: null as File | null, url: c?.thumbnailUrl ?? null })
  const [token, setToken] = useState<TokenValue>(c?.token ?? { borderColor: '#facc15' })
  const [form, setForm] = useState(() => ({
    name: c?.name ?? '',
    lore: c?.lore ?? '',
    visualDescription: c?.visualDescription ?? '',
    personality: c?.personality ?? '',
    tags: c?.tags ?? [],
    size: c?.size ?? 1,
    systemAdaptations: c
      ? fromApi(c.systemAdaptations)
      : librarySystemId
        ? [newAdaptation(systems.find((s) => s.id === librarySystemId))]
        : [],
  }))
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }))

  const submit = () => {
    if (!form.name.trim()) {
      setTab('casca')
      return toast.error('Atenção', 'Nome é obrigatório.')
    }
    const errs = validateAdaptations(form.systemAdaptations, systems, 'creatureSchema')
    setErrors(errs)
    if (Object.keys(errs).length) {
      setTab(tabOfErrors(errs, librarySystemId))
      return toast.error('Atenção', 'Corrija os campos destacados.')
    }
    // URLs do token são só leitura; vão as chaves.
    const { imageUrl: _i, thumbnailUrl: _t, ...tokenKeys } = token
    ctx.save.mutate(async () => ({
      ...form,
      token: tokenKeys,
      thumbnailKey: await resolveImageKey(art, 'monsters', c?.thumbnailKey ?? null),
      systemAdaptations: adaptationsPayload(form.systemAdaptations),
    }))
  }

  const editor = {
    value: form.systemAdaptations,
    onChange: (v: typeof form.systemAdaptations) => set('systemAdaptations', v),
    systems,
    schemaKey: 'creatureSchema' as const,
    errors,
    librarySystemId,
  }
  const mechanics = (p: BodyProps) => <CreatureMechanics {...p} />

  return (
    <ContentFormShell
      ctx={ctx}
      onSubmit={submit}
      tabs={adaptationTabs('Identidade', 'Mecânicas', form.systemAdaptations, librarySystemId)}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'casca' && (
        <div className="lib-creature-layout">
          <div className="lib-creature-side">
            <div className="lib-art-wrap">
              <ImageField
                value={art}
                onChange={setArt}
                crop={512}
                className="lib-drop--art"
                overlayText="Alterar arte"
                label="Adicionar arte da criatura"
                empty={<DropEmpty icon={<IconImage />} label="Adicionar arte" sub="JPG, PNG ou WebP · máx. 10 MB" />}
              />
              {/* "Usar arte como base": com arte nova ainda não enviada, só a URL local serve de origem. */}
              <div className="lib-token-overlay">
                <TokenEditor value={token} onChange={setToken} artUrl={art.url} artKey={art.file ? null : c?.thumbnailKey} />
              </div>
            </div>

            <div className="form-group">
              <span className="form-label">
                Tamanho
                <span className="lib-label-sub">casas no tabuleiro</span>
              </span>
              <div className="lib-size-selector" role="group" aria-label="Tamanho no tabuleiro">
                {[1, 2, 3, 4].map((n) => (
                  <button key={n} type="button" className="lib-size-btn" aria-pressed={form.size === n} onClick={() => set('size', n)} title={`${n}×${n} casas`}>
                    <span className="lib-size-grid">
                      {Array.from({ length: n * n }, (_, i) => <span key={i} className="lib-size-cell" />)}
                    </span>
                    <span className="lib-size-label">{n}×{n}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="creature-tags">Tags</label>
              <TagInput id="creature-tags" value={form.tags} onChange={(v) => set('tags', v)} placeholder="undead, boss… Enter para adicionar" />
            </div>
          </div>

          <div className="lib-creature-main">
            <div className="form-group">
              <label className="form-label" htmlFor="creature-name">Nome da criatura<span className="lib-required">*</span></label>
              <input id="creature-name" className="form-input lib-name-input" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Troll das Cavernas" required />
            </div>
            {([
              ['lore', 'Lore', 8, 'História, origem e contexto da criatura'],
              ['visualDescription', 'Descrição visual', 4, 'Aparência física como os jogadores a veem'],
              ['personality', 'Personalidade', 4, 'Comportamento, motivações e traços marcantes'],
            ] as const).map(([key, label, rows, placeholder]) => (
              <div className="form-group" key={key}>
                <label className="form-label" htmlFor={`creature-${key}`}>{label}</label>
                <textarea id={`creature-${key}`} className="form-input form-textarea" rows={rows} value={form[key]} onChange={(e) => set(key, e.target.value)} placeholder={placeholder} />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'mecanica' && (
        <div className="lib-form-section">
          <PrimaryAdaptation {...editor}>{mechanics}</PrimaryAdaptation>
        </div>
      )}

      {tab === 'adaptacoes' && (
        <div className="lib-form-section">
          <ExtraAdaptations {...editor} noun="esta criatura">{mechanics}</ExtraAdaptations>
        </div>
      )}
    </ContentFormShell>
  )
}
