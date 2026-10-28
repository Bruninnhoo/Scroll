import type { ContentInput, ContentType } from '@scrollforge/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { z } from 'zod'
import { errorMessage, fieldErrors } from '../../api/client'
import { contentApi, librariesApi } from '../../api/endpoints'
import { useRpgSystems } from '../../hooks/useRpgSystems'
import { useToast } from '../../toast'
import { IconArrowRight } from '../Icons'

const LABELS = {
  creature: { section: 'Criaturas', noun: 'Criatura', a: 'a' },
  item: { section: 'Itens', noun: 'Item', a: 'o' },
  spell: { section: 'Magias', noun: 'Magia', a: 'a' },
  map: { section: 'Mapas', noun: 'Mapa', a: 'o' },
} as const

type Body<T extends ContentType> = z.input<(typeof ContentInput)[T]>

/**
 * Carga e gravação comuns aos quatro formulários de conteúdo (RF-B02): biblioteca (nome e
 * sistema), sistemas, o conteúdo em edição e a mutação. `save` recebe uma função que monta o
 * corpo — os uploads acontecem dentro dela, então falha de upload cai no mesmo `onError`.
 */
export function useContentForm<T extends ContentType>(type: T) {
  const { libraryId = '', id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const qc = useQueryClient()
  const l = LABELS[type]

  const library = useQuery({ queryKey: ['library', libraryId], queryFn: () => librariesApi.get(libraryId) })
  const systems = useRpgSystems()
  const content = useQuery({
    queryKey: ['library', libraryId, type, id],
    queryFn: () => contentApi.get(type, libraryId, id!),
    enabled: !!id,
  })

  useEffect(() => {
    if (!content.isError) return
    toast.error('Erro', `${l.noun} não encontrad${l.a}.`)
    navigate(`/library/${libraryId}`)
  }, [content.isError, l, libraryId, navigate, toast])

  const save = useMutation({
    mutationFn: async (build: () => Promise<Body<T>>) => {
      const body = await build()
      return id ? contentApi.update(type, libraryId, id, body) : contentApi.create(type, libraryId, body)
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['library', libraryId] })
      toast.success(id ? 'Salvo!' : `Criad${l.a}!`, id ? `${l.noun} atualizad${l.a} com sucesso.` : `${l.noun} adicionad${l.a} à biblioteca.`)
      navigate(`/library/${libraryId}`)
    },
    // 422 traz a mensagem do campo (ex.: `stats.hit_points`); senão, a mensagem geral.
    onError: (err) => toast.error('Erro', Object.values(fieldErrors(err))[0] || errorMessage(err)),
  })

  return {
    type,
    libraryId,
    isEdit: !!id,
    library: library.data,
    librarySystemId: library.data?.systemId ?? null,
    systems: systems.data ?? [],
    content: content.data,
    loading: library.isLoading || systems.isLoading || content.isLoading,
    save,
  }
}

export type ContentFormCtx<T extends ContentType> = ReturnType<typeof useContentForm<T>>

type Tab = { key: string; label: string; count?: number }

/**
 * Barra fixa sob a navbar: voltar + título à esquerda, Cancelar/Salvar à direita.
 * O botão de salvar aciona o `<form id={formId}>` de fora dele.
 */
export function FormBar({
  back,
  backLabel,
  title,
  formId,
  submitLabel,
  pending,
}: {
  back: string
  backLabel: string
  title: string
  formId: string
  submitLabel: string
  pending: boolean
}) {
  return (
    <div className="lib-form-bar">
      <div className="lib-form-bar-left">
        <Link to={back} className="btn btn-ghost btn-sm" title={backLabel}>
          <span className="icon-flip">
            <IconArrowRight />
          </span>
          {backLabel}
        </Link>
        <h1 className="lib-form-bar-title">{title}</h1>
      </div>
      <div className="lib-form-bar-actions">
        <Link to={back} className="btn btn-ghost">
          Cancelar
        </Link>
        <button type="submit" form={formId} className="btn btn-primary" disabled={pending}>
          {pending ? 'Salvando...' : submitLabel}
        </button>
      </div>
    </div>
  )
}

/** Barra, prancha e abas — o markup que os quatro formulários repetiam. */
export function ContentFormShell({
  ctx,
  onSubmit,
  tabs,
  tab,
  onTab,
  children,
}: {
  ctx: Pick<ContentFormCtx<ContentType>, 'type' | 'libraryId' | 'isEdit' | 'library'> & { save: { isPending: boolean } }
  onSubmit: () => void
  tabs?: Tab[]
  tab?: string
  onTab?: (key: string) => void
  children: ReactNode
}) {
  const l = LABELS[ctx.type]
  const title = ctx.isEdit ? `Editar ${l.noun.toLowerCase()}` : `Nov${l.a} ${l.noun.toLowerCase()}`
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit()
  }

  return (
    <div className="lib-page">
      <div className="container">
        <FormBar
          back={`/library/${ctx.libraryId}`}
          backLabel={ctx.library?.name ?? 'Biblioteca'}
          title={title}
          formId="lib-content-form"
          submitLabel={ctx.isEdit ? 'Salvar alterações' : `Criar ${l.noun.toLowerCase()}`}
          pending={ctx.save.isPending}
        />

        <form id="lib-content-form" onSubmit={submit} className="lib-form" noValidate>
          {tabs && (
            <div className="lib-form-tabs">
              <div className="tabs" role="tablist">
                {tabs.map((t) => (
                  <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className="tab" onClick={() => onTab?.(t.key)}>
                    {t.label}
                    {!!t.count && <span className="lib-tab-count">{t.count}</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="lib-form-body">{children}</div>
        </form>
      </div>
    </div>
  )
}
