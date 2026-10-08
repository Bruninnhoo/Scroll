import type { ItemCategory } from '@scrollforge/shared'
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

const CATEGORIES: { value: ItemCategory; label: string }[] = [
  { value: 'weapon', label: 'Arma' },
  { value: 'armor', label: 'Armadura' },
  { value: 'potion', label: 'Poção' },
  { value: 'scroll', label: 'Pergaminho' },
  { value: 'wondrous', label: 'Item Maravilhoso' },
  { value: 'consumable', label: 'Consumível' },
  { value: 'misc', label: 'Outro' },
]

export function LibraryItemForm() {
  const ctx = useContentForm('item')
  if (ctx.loading) return <LoadingScreen label="Carregando..." />
  return <ItemForm ctx={ctx} />
}

function ItemForm({ ctx }: { ctx: ContentFormCtx<'item'> }) {
  const toast = useToast()
  const { content: item, systems, librarySystemId } = ctx
  const [tab, setTab] = useState('casca')
  const [errors, setErrors] = useState<AdaptationErrors>({})
  const [image, setImage] = useState({ file: null as File | null, url: item?.thumbnailUrl ?? null })
  const [form, setForm] = useState(() => ({
    name: item?.name ?? '',
    description: item?.description ?? '',
    tags: item?.tags ?? [],
    category: item?.category ?? null,
    starterItem: item?.starterItem ?? false,
    // Item novo em biblioteca com sistema já nasce com a adaptação desse sistema.
    systemAdaptations: item
      ? fromApi(item.systemAdaptations)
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
    const errs = validateAdaptations(form.systemAdaptations, systems, 'itemSchema')
    setErrors(errs)
    if (Object.keys(errs).length) {
      setTab(tabOfErrors(errs, librarySystemId))
      return toast.error('Atenção', 'Corrija os campos destacados.')
    }
    ctx.save.mutate(async () => ({
      ...form,
      thumbnailKey: await resolveImageKey(image, 'items', item?.thumbnailKey ?? null),
      systemAdaptations: adaptationsPayload(form.systemAdaptations),
    }))
  }

  // Campos de arma/armadura só aparecem para a categoria correspondente; os demais, sempre.
  const body = ({ adaptation, schema, errors: errs, update }: BodyProps) => (
    <SchemaFields
      fields={schema.filter((f) => f.category !== 'weapon' && f.category !== 'armor' ? true : f.category === form.category)}
      values={adaptation.stats}
      errors={errs}
      onChange={(stats) => update({ stats })}
    />
  )
  const editor = {
    value: form.systemAdaptations,
    onChange: (v: typeof form.systemAdaptations) => set('systemAdaptations', v),
    systems,
    schemaKey: 'itemSchema' as const,
    errors,
    librarySystemId,
  }

  return (
    <ContentFormShell
      ctx={ctx}
      onSubmit={submit}
      tabs={adaptationTabs('Básico', 'Mecânica', form.systemAdaptations, librarySystemId)}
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
                overlayText="Alterar ícone"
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
                <label className="lib-item-label" htmlFor="item-name">Nome *</label>
                <input
                  id="item-name"
                  className="form-input lib-item-input lib-item-name-input"
                  value={form.name}
                  onChange={(e) => set('name', e.target.value)}
                  placeholder="Nome do item"
                  required
                />
              </div>
              <div className="lib-item-row-2">
                <div className="form-group">
                  <label className="lib-item-label" htmlFor="item-category">Categoria</label>
                  <select
                    id="item-category"
                    className="form-input form-select lib-item-input"
                    value={form.category ?? ''}
                    onChange={(e) => set('category', (e.target.value || null) as ItemCategory | null)}
                  >
                    <option value="">Selecione...</option>
                    {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="lib-item-label">Tags</label>
                  <TagInput value={form.tags} onChange={(v) => set('tags', v)} placeholder="espada, fogo... (Enter)" />
                </div>
              </div>
            </div>
          </div>

          <div className="form-group lib-item-desc-group">
            <label className="lib-item-label" htmlFor="item-desc">Descrição</label>
            <textarea
              id="item-desc"
              className="form-input lib-item-input"
              rows={5}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder="Lore, aparência e propriedades narrativas do item..."
            />
          </div>

          <div className="lib-config-block">
            <label className="lib-config-toggle">
              <input type="checkbox" checked={form.starterItem} onChange={(e) => set('starterItem', e.target.checked)} aria-label="Item inicial" />
              <span className="lib-config-toggle-track">
                <span className="lib-config-toggle-thumb" />
              </span>
            </label>
            <div className="lib-config-texts">
              <span className="lib-config-title">Item Inicial</span>
              <span className="lib-config-hint">Disponível para os jogadores adicionarem ao inventário antes de iniciar a jogatina.</span>
            </div>
          </div>
        </div>
      )}

      {tab === 'mecanica' && (
        <div className="lib-form-section">
          <PrimaryAdaptation {...editor}>{body}</PrimaryAdaptation>
        </div>
      )}

      {tab === 'adaptacoes' && (
        <div className="lib-form-section">
          <ExtraAdaptations {...editor} noun="este item">{body}</ExtraAdaptations>
        </div>
      )}
    </ContentFormShell>
  )
}
