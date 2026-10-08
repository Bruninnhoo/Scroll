import type { CampaignCharacter, CharacterTemplate, Prisma, User } from '@prisma/client'
import { CampaignCharacterInput, CampaignCharacterUpdate, CharacterToken } from '@scrollforge/shared'
import type { FastifyPluginAsync } from 'fastify'
import { AppError } from '../../lib/errors.js'
import { json, prisma } from '../../lib/prisma.js'
import { presignGet } from '../../lib/r2.js'
import { ensurePlayerTokens } from '../board/service.js'
import { assertWritable, loadAccess } from '../campaigns/service.js'

const withOwner = { template: { include: { system: true } } }

type Row = CampaignCharacter & {
  template: CharacterTemplate & { system: { name: string } }
}

/** doc 02 §2.6: `maxHp` e o nome de exibição saem dos atributos da ficha. */
async function toJson(row: Row, userId: string, ownerUsername?: string | null, detail = false) {
  const attributeValues = (row.template.attributeValues ?? {}) as Record<string, unknown>
  const token = CharacterToken.parse(row.token ?? {})
  const portraitKey = row.template.portraitKey ?? token.imageKey ?? null

  const json: Record<string, unknown> = {
    id: row.id,
    campaignId: row.campaignId,
    ownerId: row.ownerId,
    templateId: row.templateId,
    characterName: row.template.name,
    characterDisplayName: typeof attributeValues.name === 'string' ? attributeValues.name : row.template.name,
    systemId: row.template.systemId,
    systemName: row.template.system.name,
    portraitUrl: await presignGet(portraitKey),
    token: {
      ...token,
      imageUrl: await presignGet(token.imageKey),
      thumbnailUrl: await presignGet(token.thumbnailKey),
    },
    currentHp: row.currentHp,
    maxHp: typeof attributeValues.max_hit_points === 'number' ? attributeValues.max_hit_points : null,
    notes: row.notes,
    isMine: row.ownerId === userId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
  if (detail) {
    json.ownerUsername = ownerUsername ?? null
    json.attributeValues = attributeValues
  }
  return json
}

/** RF-P04: `currentHp` vive entre 0 e o PV máximo da ficha. */
function assertHpInRange(currentHp: number | null | undefined, attributeValues: Record<string, unknown>) {
  if (currentHp === null || currentHp === undefined) return
  const maxHp = attributeValues.max_hit_points
  if (currentHp < 0 || (typeof maxHp === 'number' && currentHp > maxHp)) {
    throw new AppError(422, 'PV atual deve estar entre 0 e o PV máximo.', 'hp_out_of_range')
  }
}

/** RF-P02: ao entrar, o personagem recebe os itens marcados como `starter` na campanha. */
async function grantStarterItems(tx: Prisma.TransactionClient, characterId: string, campaignId: string) {
  const starters = await tx.campaignImport.findMany({
    where: { campaignId, starter: true, contentType: 'item' },
  })
  if (!starters.length) return

  const items = await tx.libraryItem.findMany({
    where: { id: { in: starters.map((i) => i.contentId) } },
    select: { id: true, name: true },
  })
  const nameOf = new Map(items.map((i) => [i.id, i.name]))

  await tx.inventoryEntry.createMany({
    data: starters.map((i) => ({
      characterId,
      importId: i.id,
      name: i.customName ?? nameOf.get(i.contentId) ?? 'Item',
      quantity: i.starterQuantity ?? 1,
    })),
    skipDuplicates: true,
  })
}

const campaignCharactersRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)

  async function loadCharacter(campaignId: string, id: string) {
    const row = await prisma.campaignCharacter.findUnique({ where: { id }, include: withOwner })
    if (!row || row.campaignId !== campaignId) {
      throw new AppError(404, 'Ficha de campanha não encontrada.', 'not_found')
    }
    return row
  }

  app.get<{ Params: { cid: string } }>('/campaigns/:cid/characters', async (req) => {
    await loadAccess(req.params.cid, req.user.sub)
    const rows = await prisma.campaignCharacter.findMany({
      where: { campaignId: req.params.cid },
      orderBy: { createdAt: 'asc' },
      include: withOwner,
    })
    return Promise.all(rows.map((r) => toJson(r, req.user.sub)))
  })

  app.get<{ Params: { cid: string; id: string } }>('/campaigns/:cid/characters/:id', async (req) => {
    await loadAccess(req.params.cid, req.user.sub)
    const row = await loadCharacter(req.params.cid, req.params.id)
    const owner = await prisma.user.findUnique({ where: { id: row.ownerId } })
    return toJson(row, req.user.sub, owner?.username, true)
  })

  // RF-P01/RN-05: uma ficha por usuário por campanha, e a ficha tem de ser dele.
  app.post<{ Params: { cid: string } }>('/campaigns/:cid/characters', async (req, reply) => {
    const access = await loadAccess(req.params.cid, req.user.sub)
    assertWritable(access)
    const input = CampaignCharacterInput.parse(req.body)

    const template = await prisma.characterTemplate.findUnique({ where: { id: input.templateId } })
    if (!template) throw new AppError(404, 'Ficha não encontrada', 'not_found')
    if (template.ownerId !== req.user.sub) {
      throw new AppError(422, 'Esta ficha não pertence ao jogador.', 'not_owner')
    }
    assertHpInRange(input.currentHp, (template.attributeValues ?? {}) as Record<string, unknown>)

    if (await prisma.campaignCharacter.findUnique({
      where: { campaignId_ownerId: { campaignId: access.campaign.id, ownerId: req.user.sub } },
    })) {
      throw new AppError(422, 'Você já tem uma ficha nesta campanha.', 'duplicate')
    }

    const row = await prisma.$transaction(async (tx) => {
      const created = await tx.campaignCharacter.create({
        data: {
          campaignId: access.campaign.id,
          ownerId: req.user.sub,
          templateId: template.id,
          currentHp: input.currentHp ?? null,
          notes: input.notes ?? null,
          token: json(template.token ?? {}), // doc 02 §2.6: token copiado da ficha
        },
        include: withOwner,
      })
      await grantStarterItems(tx, created.id, access.campaign.id)
      return created
    })

    // RF-P03: o personagem ganha token no tabuleiro de toda sessão ainda aberta.
    const open = await prisma.session.findMany({
      where: { campaignId: access.campaign.id, status: { in: ['scheduled', 'active'] } },
    })
    for (const session of open) await ensurePlayerTokens(app.board, session, [row])

    return reply.status(201).send(await toJson(row, req.user.sub, null, true))
  })

  app.patch<{ Params: { cid: string; id: string } }>('/campaigns/:cid/characters/:id', async (req) => {
    const access = await loadAccess(req.params.cid, req.user.sub)
    assertWritable(access)
    const row = await loadCharacter(req.params.cid, req.params.id)

    const isMine = row.ownerId === req.user.sub
    if (!isMine && !access.isOwner) {
      throw new AppError(403, 'Sem permissão para modificar esta ficha.', 'forbidden')
    }
    const { templateId, ...rest } = CampaignCharacterUpdate.parse(req.body)

    // RF-P04: só o Mestre troca a ficha vinculada, e ela continua tendo de ser do dono do personagem.
    if (templateId !== undefined && templateId !== row.templateId) {
      if (!access.isOwner) throw new AppError(403, 'Apenas o mestre pode trocar a ficha vinculada.', 'forbidden')
      const template = await prisma.characterTemplate.findUnique({ where: { id: templateId } })
      if (!template) throw new AppError(404, 'Ficha não encontrada', 'not_found')
      if (template.ownerId !== row.ownerId) {
        throw new AppError(422, 'Esta ficha não pertence ao jogador.', 'not_owner')
      }
    }

    assertHpInRange(rest.currentHp, (row.template.attributeValues ?? {}) as Record<string, unknown>)

    const updated = await prisma.campaignCharacter.update({
      where: { id: row.id },
      data: { ...rest, ...(rest.token ? { token: json(rest.token) } : {}), ...(templateId ? { templateId } : {}) },
      include: withOwner,
    })
    return toJson(updated, req.user.sub, null, true)
  })

  app.delete<{ Params: { cid: string; id: string } }>('/campaigns/:cid/characters/:id', async (req, reply) => {
    const access = await loadAccess(req.params.cid, req.user.sub)
    assertWritable(access)
    const row = await loadCharacter(req.params.cid, req.params.id)
    if (row.ownerId !== req.user.sub && !access.isOwner) {
      throw new AppError(403, 'Sem permissão para modificar esta ficha.', 'forbidden')
    }

    await prisma.campaignCharacter.delete({ where: { id: row.id } })
    return reply.status(204).send()
  })
}

export default campaignCharactersRoutes
