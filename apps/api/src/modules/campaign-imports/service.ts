import type { Campaign, CampaignImport, Prisma } from '@prisma/client'
import type { ContentType } from '@scrollforge/shared'
import { json, prisma } from '../../lib/prisma.js'
import { presignGet } from '../../lib/r2.js'
import { CONTENT, CONTENT_TYPES, includeFor, toContentJson } from '../libraries/service.js'

type Row = Record<string, unknown> & { id: string; libraryId: string; sourceId?: string | null }
type Extra = { customName?: string | null; overrides?: Record<string, unknown> | null }

const key = (type: ContentType, id: string) => `${type}:${id}`

/** Campos que pertencem à linha original e não podem viajar para a cópia. */
const NOT_COPIED = ['id', 'libraryId', 'creatorId', 'sourceId', 'importsCount', 'createdAt', 'updatedAt']

/** C15/RF-M02: uma biblioteca privada por campanha, referenciada por FK. */
async function ensurePrivateLibrary(tx: Prisma.TransactionClient, campaign: Campaign, userId: string) {
  if (campaign.privateLibraryId) return campaign.privateLibraryId
  const library = await tx.library.create({
    data: {
      creatorId: userId,
      name: campaign.name,
      systemId: campaign.systemId,
      visibility: 'private',
      description: `Conteúdo importado para ${campaign.name}`,
    },
  })
  await tx.campaign.update({ where: { id: campaign.id }, data: { privateLibraryId: library.id } })
  return library.id
}

/**
 * RF-M02: a campanha fica com uma cópia própria, ligada à origem por `sourceId` —
 * é a cópia que recebe `customName`/`overrides` (C12), sem tocar no conteúdo original.
 */
async function copyContent(
  tx: Prisma.TransactionClient,
  type: ContentType,
  row: Row,
  libraryId: string,
  userId: string,
  extra?: Extra,
) {
  const { adaptations, ...fields } = row as Row & { adaptations?: Record<string, unknown>[] }
  const data: Record<string, unknown> = Object.fromEntries(
    Object.entries(fields).filter(([k]) => !NOT_COPIED.includes(k)),
  )

  // Overrides só alcançam campos que a cópia já tem — nada de criar coluna por payload.
  for (const [k, v] of Object.entries(extra?.overrides ?? {})) if (k in data) data[k] = v
  if (extra?.customName) data.name = extra.customName

  if ('token' in data) data.token = json(data.token)
  data.libraryId = libraryId
  data.creatorId = userId
  data.sourceId = row.id
  data.visibility = 'private'

  if (adaptations?.length && CONTENT[type].adaptationFk) {
    data.adaptations = {
      create: adaptations.map((a) => {
        const { id, creatureId, itemId, spellId, ...keep } = a
        return { ...keep, stats: json(keep.stats), actions: json(keep.actions), specialAbilities: json(keep.specialAbilities), defenses: json(keep.defenses), lootTable: json(keep.lootTable) }
      }),
    }
  }
  return CONTENT[type].delegate(tx).create({ data })
}

/**
 * RN-15: já importado é ignorado. Conta como já importado tanto o próprio id quanto o
 * `sourceId` do que foi importado — importar o original de uma cópia é a mesma coisa.
 */
async function importedKeys(campaignId: string) {
  const imports = await prisma.campaignImport.findMany({ where: { campaignId } })
  const keys = new Set(imports.map((i) => key(i.contentType, i.contentId)))

  for (const type of CONTENT_TYPES) {
    const ids = imports.filter((i) => i.contentType === type).map((i) => i.contentId)
    if (!ids.length) continue
    const rows = await CONTENT[type].delegate().findMany({
      where: { id: { in: ids } },
      select: { sourceId: true },
    })
    for (const row of rows) if (row.sourceId) keys.add(key(type, row.sourceId as string))
  }
  return keys
}

export type Selection = { type: ContentType; row: Row }

export async function runImport(
  campaign: Campaign,
  userId: string,
  selections: Selection[],
  mode: 'full' | 'partial' | 'direct',
  extra?: Extra,
) {
  const keys = await importedKeys(campaign.id)
  const fresh = selections.filter(
    (s) => !keys.has(key(s.type, s.row.id)) && !(s.row.sourceId && keys.has(key(s.type, s.row.sourceId))),
  )
  if (!fresh.length) return { importedCount: 0, privateLibraryId: campaign.privateLibraryId, entries: [] }

  return prisma.$transaction(async (tx) => {
    const privateLibraryId = await ensurePrivateLibrary(tx, campaign, userId)
    const entries: CampaignImport[] = []
    const perLibrary = new Map<string, number>()

    for (const { type, row } of fresh) {
      await copyContent(tx, type, row, privateLibraryId, userId, extra)
      entries.push(
        await tx.campaignImport.create({
          data: {
            campaignId: campaign.id,
            contentType: type,
            contentId: row.id,
            libraryId: row.libraryId,
            importMode: mode,
            customName: extra?.customName ?? null,
            ...(extra?.overrides ? { overrides: json(extra.overrides) } : {}),
            // RF-M06: item marcado como inicial na biblioteca já entra inicial na campanha.
            starter: type === 'item' && row.starterItem === true,
            starterQuantity: type === 'item' && row.starterItem === true ? 1 : null,
            importedById: userId,
          },
        }),
      )
      // RF-M08: contador do conteúdo e, abaixo, da biblioteca de origem.
      await CONTENT[type].delegate(tx).updateMany({
        where: { id: row.id },
        data: { importsCount: { increment: 1 } },
      })
      perLibrary.set(row.libraryId, (perLibrary.get(row.libraryId) ?? 0) + 1)
    }

    for (const [libraryId, count] of perLibrary) {
      await tx.library.updateMany({ where: { id: libraryId }, data: { importsCount: { increment: count } } })
    }
    return { importedCount: fresh.length, privateLibraryId, entries }
  })
}

/**
 * RF-M05: remover a importação leva junto a cópia na biblioteca privada.
 * Remove todas as entradas com o mesmo `(contentType, contentId)` — entradas legadas incluídas.
 */
export async function removeImports(campaign: Campaign, imports: CampaignImport[]) {
  if (!imports.length) return 0
  return prisma.$transaction(async (tx) => {
    for (const imp of imports) {
      if (campaign.privateLibraryId) {
        await CONTENT[imp.contentType].delegate(tx).deleteMany({
          where: { libraryId: campaign.privateLibraryId, sourceId: imp.contentId },
        })
      }
      await tx.campaignImport.deleteMany({
        where: { campaignId: campaign.id, contentType: imp.contentType, contentId: imp.contentId },
      })
    }
    return imports.length
  })
}

/** Nº de conteúdos originais (não-cópias) da biblioteca — a UI usa para dizer Completo/Parcial. */
async function libraryTotals(ids: string[]) {
  const totals = new Map(ids.map((id) => [id, 0]))
  if (!ids.length) return totals

  for (const type of CONTENT_TYPES) {
    const rows = await CONTENT[type].delegate().findMany({
      where: { libraryId: { in: ids }, sourceId: null },
      select: { libraryId: true },
    })
    for (const row of rows) {
      const id = row.libraryId as string
      totals.set(id, (totals.get(id) ?? 0) + 1)
    }
  }
  return totals
}

/** doc 02 §2.5.1, agora com `id` único (C1) e URLs derivadas a cada resposta (C18). */
export async function toImportEntries(imports: CampaignImport[]) {
  const contents = new Map<string, Record<string, unknown>>()
  for (const type of CONTENT_TYPES) {
    const ids = imports.filter((i) => i.contentType === type).map((i) => i.contentId)
    if (!ids.length) continue
    const rows = await CONTENT[type].delegate().findMany({
      where: { id: { in: ids } },
      include: includeFor(type),
    })
    for (const row of rows) contents.set(key(type, row.id as string), row)
  }

  const libraryIds = [...new Set(imports.map((i) => i.libraryId).filter((id): id is string => !!id))]
  const [libraries, totals] = await Promise.all([
    prisma.library.findMany({ where: { id: { in: libraryIds } } }),
    libraryTotals(libraryIds),
  ])
  const libraryById = new Map(libraries.map((l) => [l.id, l]))

  return Promise.all(
    imports.map(async (imp) => {
      const content = contents.get(key(imp.contentType, imp.contentId))
      const library = imp.libraryId ? libraryById.get(imp.libraryId) : null
      return {
        id: imp.id,
        contentType: imp.contentType,
        contentId: imp.contentId,
        name: imp.customName ?? (content?.name as string) ?? 'Conteúdo removido',
        thumbnailUrl: await presignGet(content?.thumbnailKey as string | null),
        imageUrl: await presignGet(content?.imageKey as string | null),
        content: content ? await toContentJson(imp.contentType, content) : null,
        libraryId: imp.libraryId,
        libraryName: library?.name ?? null,
        libraryIconUrl: await presignGet(library?.iconKey),
        libraryTotalCount: imp.libraryId ? (totals.get(imp.libraryId) ?? 0) : null,
        importMode: imp.importMode,
        customName: imp.customName,
        overrides: imp.overrides,
        starter: imp.starter,
        starterQuantity: imp.starterQuantity,
        importedById: imp.importedById,
        createdAt: imp.createdAt,
      }
    }),
  )
}
