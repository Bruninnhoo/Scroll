import { useState } from 'react'
import { LoadingScreen } from '../components/Layout'
import { TagInput } from '../components/TagInput'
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
import { ImageField, resolveImageKey } from '../components/library-forms/ImageField'
import { SchemaFields } from '../components/library-forms/SchemaFields'
import { useToast } from '../toast'

/** Ordem e rótulos dos grupos de `spellSchema` (campo `group`); grupo desconhecido vai para Mecânicas. */
const SPELL_GROUPS = [
  { key: 'header', label: 'Identificação' },
  { key: 'casting', label: 'Conjuração' },
  { key: 'components', label: 'Componentes' },
  { key: 'duration', label: 'Duração' },
  { key: 'mechanics', label: 'Mecânicas' },
  { key: 'scaling', label: 'Escalonamento' },
  { key: 'access', label: 'Acesso' },
]
const KNOWN = new Set(SPELL_GROUPS.map((g) => g.key))

function SpellStats({ adaptation, schema, errors, update }: BodyProps) {
  const onChange = (stats: Record<string, unknown>) => update({ stats })
  if (!schema.length) return <SchemaFields fields={[]} values={adaptation.stats} onChange={onChange} />
  return (
    <>
      {SPELL_GROUPS.map((g) => {
        const fields = schema.filter((f) => (f.group && KNOWN.has(f.group) ? f.group : 'mechanics') === g.key)
        if (!fields.length) return null
        return (
          <div key={g.key} className="lib-form-subsection">
            <h4 className="lib-form-subsection-title">{g.label}</h4>
            <SchemaFields fields={fields} values={adaptation.stats} errors={errors} onChange={onChange} className="lib-form-grid-3" />
          </div>
        )
      })}
    </>
  )
}

export function LibrarySpellForm() {
  const ctx = useContentForm('spell')
  if (ctx.loading) return <LoadingScreen label="Carregando..." />
  return <SpellForm ctx={ctx} />
}

function SpellForm({ ctx }: { ctx: ContentFormCtx<'spell'> }) {
  const toast = useToast()
  const { content: spell, systems, librarySystemId } = ctx
  const [tab, setTab] = useState('casca')
  const [errors, setErrors] = useState<AdaptationErrors>({})
  const [image, setImage] = useState({ file: null as File | null, url: spell?.thumbnailUrl ?? null })
  const [form, setForm] = useState(() => ({
    name: spell?.name ?? '',
    description: spell?.description ?? '',
    tags: spell?.tags ?? [],
    systemAdaptations: spell
      ? fromApi(spell.systemAdaptations)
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
    const errs = validateAdaptations(form.systemAdaptations, systems, 'spellSchema')
    setErrors(errs)
    if (Object.keys(errs).length) {
      setTab(tabOfErrors(errs, librarySystemId))
      return toast.error('Atenção', 'Corrija os campos destacados.')
    }
    ctx.save.mutate(async () => ({
      ...form,
      thumbnailKey: await resolveImageKey(image, 'spells', spell?.thumbnailKey ?? null),
      systemAdaptations: adaptationsPayload(form.systemAdaptations),
    }))
  }

  const editor = {
    value: form.systemAdaptations,
    onChange: (v: typeof form.systemAdaptations) => set('systemAdaptations', v),
    systems,
    schemaKey: 'spellSchema' as const,
    errors,
    librarySystemId,
  }

  return (
    <ContentFormShell
      ctx={ctx}
      onSubmit={submit}
      tabs={adaptationTabs('Casca', 'Mecânica', form.systemAdaptations, librarySystemId)}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'casca' && (
        <div className="lib-item-profile">
          <div className="lib-item-profile-top">
            <div className="lib-item-thumb-col">
              <ImageField
                value={image}
                onChange={setImage}
                className="lib-art-upload lib-item-icon-upload"
                imgClassName="lib-item-icon-img"
                overlayText="Alterar imagem"
                empty={
                  <div className="lib-item-upload-empty">
                    <span className="lib-item-upload-arrow">↑</span>
                    <span className="lib-item-upload-cta">Upload da imagem</span>
                  </div>
                }
              />
              <span className="lib-item-upload-hint">PNG recomendado</span>
            </div>

            <div className="lib-item-info-col">
              <div className="form-group">
                <label className="lib-item-label" htmlFor="spell-name">Nome *</label>
                <input
                  id="spell-name"
                  className="form-input lib-item-input lib-item-name-input"
                  value={form.name}
                  onChange={(e) => set('name', e.target.value)}
                  placeholder="Nome da magia"
                  required
                />
              </div>
              <div className="form-group">
                <label className="lib-item-label">Tags</label>
                <TagInput value={form.tags} onChange={(v) => set('tags', v)} placeholder="fogo, área... (Enter)" />
              </div>
            </div>
          </div>

          <div className="form-group lib-item-desc-group">
            <label className="lib-item-label" htmlFor="spell-desc">Descrição</label>
            <textarea
              id="spell-desc"
              className="form-input lib-item-input"
              rows={8}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder="Texto completo da magia como aparece no livro..."
            />
          </div>
        </div>
      )}

      {tab === 'mecanica' && (
        <div className="lib-form-section">
          <PrimaryAdaptation {...editor}>{SpellStats}</PrimaryAdaptation>
        </div>
      )}

      {tab === 'adaptacoes' && (
        <div className="lib-form-section">
          <ExtraAdaptations {...editor} noun="esta magia">{SpellStats}</ExtraAdaptations>
        </div>
      )}
    </ContentFormShell>
  )
}
