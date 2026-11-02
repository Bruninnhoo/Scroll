import type { Library, Prisma } from '@prisma/client'
import {
  CharacterToken,
  SchemaField,
  validateSchemaFields,
  type ContentType,
  type SystemAdaptationInput,
} from '@scrollforge/shared'
import { AppError, ValidationError } from '../../lib/errors.js'
import { json, prisma } from '../../lib/prisma.js'
import { presignGet } from '../../lib/r2.js'

/**
 * Os quatro tipos de conteúdo têm o mesmo ciclo de vida; só mudam a tabela, a FK da
 * adaptação e o schema do sistema que valida `stats`. Uma tabela em vez de quatro módulos.
 * ponytail: os delegates do Prisma não compartilham tipo, então o acesso é destipado aqui;
 * a tipagem volta na borda (Zod valida a entrada, `toContentJson` molda a saída).
 */
type Delegate = {
  findMany(args?: unknown): Promise<Record<string, unknown>[]>
  findUnique(args: unknown): Promise<Record<string, unknown> | null>
  count(args?: unknown): Promise<number>
  create(args: unknown): Promise<Record<string, unknown>>
  update(args: unknown): Promise<Record<string, unknown>>
  delete(args: unknown): Promise<unknown>
  updateMany(args: unknown): Promise<{ count: number }>
  deleteMany(args: unknown): Promise<{ count: number }>
}

type ContentMeta = {
  plural: string
  relation: 'creatures' | 'items' | 'spells' | 'maps'
  adaptationFk: 'creatureId' | 'itemId' | 'spellId' | null
  schemaKey: 'creatureSchema' | 'itemSchema' | 'spellSchema' | null
  notFound: string
  delegate: (tx?: Prisma.TransactionClient) => Delegate
}

export const CONTENT: Record<ContentType, ContentMeta> = {
  creature: {
    plural: 'creatures',
    relation: 'creatures',
    adaptationFk: 'creatureId',
    schemaKey: 'creatureSchema',
    notFound: 'Criatura não encontrada.',
    delegate: (tx) => (tx ?? prisma).libraryCreature as unknown as Delegate,
  },
  item: {
    plural: 'items',
    relation: 'items',
    adaptationFk: 'itemId',
    schemaKey: 'itemSchema',
    notFound: 'Item não encontrado.',
    delegate: (tx) => (tx ?? prisma).libraryItem as unknown as Delegate,
  },
  spell: {
    plural: 'spells',
    relation: 'spells',
    adaptationFk: 'spellId',
    schemaKey: 'spellSchema',
    notFound: 'Magia não encontrada.',
    delegate: (tx) => (tx ?? prisma).librarySpell as unknown as Delegate,
  },
  map: {
    plural: 'maps',
    relation: 'maps',
    adaptationFk: null,
    schemaKey: null,
    notFound: 'Mapa não encontrado.',
    delegate: (tx) => (tx ?? prisma).libraryMap as unknown as Delegate,
  },
}

export const CONTENT_TYPES = Object.keys(CONTENT) as ContentType[]

/**
 * RN-13 / C8: biblioteca `private` ou `unlisted` de terceiros responde 404 — a existência
 * dela não é revelada. `forWrite` exige o criador (RF-B08).
 */
export async function loadLibrary(id: string, userId: string, forWrite = false) {
  const library = await prisma.library.findUnique({ where: { id } })
  if (!library) throw new AppError(404, 'Biblioteca não encontrada', 'not_found')

  const isMine = library.creatorId === userId
  if (!isMine && library.visibility !== 'public') {
    throw new AppError(404, 'Biblioteca não encontrada', 'not_found')
  }
  if (forWrite && !isMine) throw new AppError(403, 'Sem permissão.', 'forbidden')
  return { library, isMine }
}

/** RF-B04: `stats` de cada adaptação é validado contra o schema do sistema declarado. */
export async function validateAdaptations(type: ContentType, list: SystemAdaptationInput[] | undefined) {
  const { schemaKey } = CONTENT[type]
  if (!schemaKey || !list?.length) return

  const systemIds = [...new Set(list.map((a) => a.systemId).filter((id): id is string => !!id))]
  if (!systemIds.length) return

  const systems = await prisma.rpgSystem.findMany({ where: { id: { in: systemIds } } })
  const byId = new Map(systems.map((s) => [s.id, s]))

  const errors: Record<string, string[]> = {}
  for (const adaptation of list) {
    if (!adaptation.systemId) continue
    const system = byId.get(adaptation.systemId)
    if (!system) {
      ;(errors.systemId ??= []).push('Sistema não encontrado')
      continue
    }
    const fields = SchemaField.array().parse(system[schemaKey] ?? [])
    for (const [key, messages] of Object.entries(validateSchemaFields(fields, adaptation.stats))) {
      ;(errors[`stats.${key}`] ??= []).push(...messages)
    }
  }
  if (Object.keys(errors).length) throw new ValidationError(errors)
}

/** Adaptações são substituídas por inteiro: o formulário sempre manda a lista completa. */
export function adaptationsWrite(
  type: ContentType,
  list: SystemAdaptationInput[] | undefined,
  replace: boolean,
) {
  if (!list || !CONTENT[type].adaptationFk) return {}
  const create = list.map((a) => ({
    contentType: type,
    systemId: a.systemId ?? null,
    systemName: a.systemName ?? null,
    stats: json(a.stats),
    actions: json(a.actions),
    specialAbilities: json(a.specialAbilities),
    defenses: json(a.defenses),
    lootTable: json(a.lootTable),
  }))
  return { adaptations: { ...(replace ? { deleteMany: {} } : {}), create } }
}

export const ADAPTATION_INCLUDE = { adaptations: true } as const

/** Inclui adaptações só nos tipos que as têm (mapa não tem). */
export const includeFor = (type: ContentType) => (CONTENT[type].adaptationFk ? ADAPTATION_INCLUDE : undefined)

/** C18: `*Url` derivados das chaves a cada resposta, nunca persistidos. */
export async function toContentJson(type: ContentType, row: Record<string, unknown>) {
  const { adaptations, ...rest } = row as Record<string, unknown> & {
    adaptations?: Record<string, unknown>[]
  }
  const out: Record<string, unknown> = {
    ...rest,
    contentType: type,
    thumbnailUrl: await presignGet(rest.thumbnailKey as string | null),
  }

  if (type === 'map') out.imageUrl = await presignGet(rest.imageKey as string | null)
  if (type === 'creature') {
    const token = CharacterToken.parse(rest.token ?? {})
    out.token = {
      ...token,
      imageUrl: await presignGet(token.imageKey),
      thumbnailUrl: await presignGet(token.thumbnailKey),
    }
  }
  if (adaptations) {
    out.systemAdaptations = adaptations.map((a) => {
      const { creatureId, itemId, spellId, contentType, ...keep } = a
      return keep
    })
  }
  return out
}

type LibraryRow = Library & { creator?: { username: string } | null }

export async function toLibraryJson(library: LibraryRow, userId: string, liked = false, counts?: ContentCounts) {
  return {
    id: library.id,
    name: library.name,
    description: library.description,
    creatorId: library.creatorId,
    creatorUsername: library.creator?.username ?? null,
    systemId: library.systemId,
    visibility: library.visibility,
    tags: library.tags,
    thumbnailKey: library.thumbnailKey,
    thumbnailUrl: await presignGet(library.thumbnailKey),
    iconKey: library.iconKey,
    iconUrl: await presignGet(library.iconKey),
    likesCount: library.likesCount,
    reviewsCount: library.reviewsCount,
    reviewsAvg: library.reviewsAvg,
    importsCount: library.importsCount,
    isMine: library.creatorId === userId,
    liked,
    ...(counts && { counts }),
    createdAt: library.createdAt,
    updatedAt: library.updatedAt,
  }
}

export type ContentCounts = { creatures: number; items: number; spells: number; maps: number }

/**
 * Quantos conteúdos cada biblioteca tem, por tipo (card do marketplace). Em biblioteca alheia
 * só o que é `public` conta — o mesmo recorte de RN-13 aplicado no detalhe.
 */
export async function contentCounts(libraries: { id: string; creatorId: string }[], userId: string) {
  const counts = new Map<string, ContentCounts>(
    libraries.map((l) => [l.id, { creatures: 0, items: 0, spells: 0, maps: 0 }]),
  )
  const mine = new Set(libraries.filter((l) => l.creatorId === userId).map((l) => l.id))
  const delegates = {
    creatures: prisma.libraryCreature,
    items: prisma.libraryItem,
    spells: prisma.librarySpell,
    maps: prisma.libraryMap,
  }
  for (const [plural, delegate] of Object.entries(delegates) as [keyof ContentCounts, typeof prisma.libraryMap][]) {
    const groups = await delegate.groupBy({
      by: ['libraryId', 'visibility'],
      where: { libraryId: { in: [...counts.keys()] } },
      _count: { _all: true },
    })
    for (const g of groups) {
      if (g.visibility !== 'public' && !mine.has(g.libraryId)) continue
      counts.get(g.libraryId)![plural] += g._count._all
    }
  }
  return counts
}

/**
 * Até 4 imagens do próprio conteúdo por biblioteca, para a capa do card virar um mosaico em vez
 * de monograma. Mapas primeiro (são as imagens maiores). Mesmo recorte de visibilidade das contagens.
 */
export async function contentPreviews(libraries: { id: string; creatorId: string }[], userId: string) {
  const previews = new Map<string, string[]>(libraries.map((l) => [l.id, []]))
  const mine = new Set(libraries.filter((l) => l.creatorId === userId).map((l) => l.id))
  const where = { libraryId: { in: [...previews.keys()] }, thumbnailKey: { not: null } }
  const select = { libraryId: true, visibility: true, thumbnailKey: true }
  // ponytail: traz todas as miniaturas da página e corta em memória; com acervos grandes,
  // trocar por uma consulta com limite por biblioteca (window function).
  const maps = await prisma.libraryMap.findMany({ where: { libraryId: where.libraryId }, select: { ...select, imageKey: true } })
  const rows = [
    ...maps.map((m) => ({ ...m, thumbnailKey: m.thumbnailKey ?? m.imageKey })),
    ...(await prisma.libraryCreature.findMany({ where, select })),
    ...(await prisma.libraryItem.findMany({ where, select })),
    ...(await prisma.librarySpell.findMany({ where, select })),
  ]
  for (const r of rows) {
    const list = previews.get(r.libraryId)!
    if (list.length >= 4 || (r.visibility !== 'public' && !mine.has(r.libraryId))) continue
    const url = await presignGet(r.thumbnailKey)
    if (url) list.push(url)
  }
  return previews
}

/** RF-B07: contadores saem sempre de uma recontagem, nunca de incremento solto. */
export async function recalcLibraryStats(libraryId: string) {
  const [likesCount, aggregate] = await Promise.all([
    prisma.marketplaceLike.count({ where: { contentType: 'library', contentId: libraryId } }),
    prisma.marketplaceReview.aggregate({
      where: { contentType: 'library', contentId: libraryId },
      _count: true,
      _avg: { rating: true },
    }),
  ])
  await prisma.library.updateMany({
    where: { id: libraryId },
    data: {
      likesCount,
      reviewsCount: aggregate._count,
      reviewsAvg: Math.round((aggregate._avg.rating ?? 0) * 100) / 100,
    },
  })
}
