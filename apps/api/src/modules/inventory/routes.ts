import type { InventoryEntry } from '@prisma/client'
import { InventoryInput, InventoryUpdate } from '@scrollforge/shared'
import type { FastifyPluginAsync } from 'fastify'
import { AppError } from '../../lib/errors.js'
import { prisma } from '../../lib/prisma.js'
import { presignGet } from '../../lib/r2.js'
import { assertWritable, loadAccess, type CampaignAccess } from '../campaigns/service.js'

/** RN-08/RN-09: o personagem é do jogador; o Mestre também alcança (leitura e escrita). */
export async function loadOwnCharacter(campaignId: string, characterId: string, access: CampaignAccess, userId: string) {
  const character = await prisma.campaignCharacter.findUnique({ where: { id: characterId } })
  if (!character || character.campaignId !== campaignId) {
    throw new AppError(404, 'Ficha de campanha não encontrada.', 'not_found')
  }
  const isMine = character.ownerId === userId
  if (!isMine && !access.isOwner) throw new AppError(403, 'Acesso negado.', 'forbidden')
  return { character, isMine }
}

// Inventário só guarda itens, então a miniatura vem sempre de `LibraryItem`.
async function toJson(entry: InventoryEntry & { import?: { contentId: string } | null }) {
  const item = entry.import
    ? await prisma.libraryItem.findUnique({
        where: { id: entry.import.contentId },
        select: { thumbnailKey: true },
      })
    : null
  return {
    thumbnailUrl: await presignGet(item?.thumbnailKey),
    id: entry.id,
    importId: entry.importId,
    name: entry.name,
    quantity: entry.quantity,
    equipped: entry.equipped,
    notes: entry.notes,
  }
}

const listFor = async (characterId: string) => {
  const entries = await prisma.inventoryEntry.findMany({
    where: { characterId },
    orderBy: { name: 'asc' },
    include: { import: { select: { contentId: true } } },
  })
  return Promise.all(entries.map(toJson))
}

const inventoryRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)
  const base = '/campaigns/:cid/characters/:id/inventory'

  app.get<{ Params: { cid: string; id: string } }>(base, async (req) => {
    const access = await loadAccess(req.params.cid, req.user.sub)
    const { character } = await loadOwnCharacter(req.params.cid, req.params.id, access, req.user.sub)
    return listFor(character.id)
  })

  // RF-I01/I03: adicionar soma à quantidade do que já está lá. Devolve a lista inteira.
  app.post<{ Params: { cid: string; id: string } }>(base, async (req) => {
    const access = await loadAccess(req.params.cid, req.user.sub)
    assertWritable(access)
    const { character } = await loadOwnCharacter(req.params.cid, req.params.id, access, req.user.sub)
    const { importId, quantity } = InventoryInput.parse(req.body)

    const imported = await prisma.campaignImport.findUnique({ where: { id: importId } })
    if (!imported || imported.campaignId !== req.params.cid || imported.contentType !== 'item') {
      throw new AppError(404, 'Item não encontrado na campanha.', 'not_found')
    }
    // RN-08: jogador só adiciona item inicial; o Mestre adiciona qualquer item importado.
    if (!access.isOwner && !imported.starter) {
      throw new AppError(403, 'Apenas itens iniciais podem ser adicionados por jogadores.', 'forbidden')
    }

    const item = await prisma.libraryItem.findUnique({ where: { id: imported.contentId } })
    await prisma.inventoryEntry.upsert({
      where: { characterId_importId: { characterId: character.id, importId } },
      create: {
        characterId: character.id,
        importId,
        name: imported.customName ?? item?.name ?? 'Item',
        quantity,
      },
      update: { quantity: { increment: quantity } },
    })
    return listFor(character.id)
  })

  app.patch<{ Params: { cid: string; id: string; entryId: string } }>(
    `${base}/:entryId`,
    async (req) => {
      const access = await loadAccess(req.params.cid, req.user.sub)
      assertWritable(access)
      const { character } = await loadOwnCharacter(req.params.cid, req.params.id, access, req.user.sub)

      const entry = await prisma.inventoryEntry.findUnique({ where: { id: req.params.entryId } })
      if (!entry || entry.characterId !== character.id) {
        throw new AppError(404, 'Item não encontrado no inventário.', 'not_found')
      }
      const updated = await prisma.inventoryEntry.update({
        where: { id: entry.id },
        data: InventoryUpdate.parse(req.body),
        include: { import: { select: { contentId: true } } },
      })
      return toJson(updated)
    },
  )

  app.delete<{ Params: { cid: string; id: string; entryId: string } }>(
    `${base}/:entryId`,
    async (req, reply) => {
      const access = await loadAccess(req.params.cid, req.user.sub)
      assertWritable(access)
      const { character } = await loadOwnCharacter(req.params.cid, req.params.id, access, req.user.sub)

      const { count } = await prisma.inventoryEntry.deleteMany({
        where: { id: req.params.entryId, characterId: character.id },
      })
      if (!count) throw new AppError(404, 'Item não encontrado no inventário.', 'not_found')
      return reply.status(204).send()
    },
  )
}

export default inventoryRoutes
