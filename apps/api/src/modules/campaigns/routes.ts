import type { Prisma } from '@prisma/client'
import { CampaignInput, CampaignUpdate, JoinCampaignInput } from '@scrollforge/shared'
import type { FastifyPluginAsync } from 'fastify'
import { AppError } from '../../lib/errors.js'
import { prisma } from '../../lib/prisma.js'
import { assertGM, generateInviteCode, loadAccess, toCampaignJson } from './service.js'

// Lista leva a próxima sessão e os jogadores para o início e os cards mostrarem a mesa, não contagens.
const LIST_INCLUDE = {
  system: true,
  members: { include: { user: true }, orderBy: { joinedAt: 'asc' } },
  sessions: { where: { status: { in: ['active', 'scheduled'] } }, orderBy: { sessionNumber: 'asc' } },
} satisfies Prisma.CampaignInclude

const campaignsRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)

  // RF-C03: dono ou membro; arquivadas só com includeArchived=true (RN-04).
  app.get<{ Querystring: { includeArchived?: string } }>('/campaigns', async (req) => {
    const userId = req.user.sub
    const campaigns = await prisma.campaign.findMany({
      where: {
        members: { some: { userId } },
        ...(req.query.includeArchived === 'true' ? {} : { status: { not: 'archived' } }),
      },
      orderBy: { createdAt: 'desc' },
      include: LIST_INCLUDE,
    })
    return Promise.all(campaigns.map((c) => toCampaignJson(c, userId)))
  })

  app.post('/campaigns', async (req, reply) => {
    const input = CampaignInput.parse(req.body)
    if (!(await prisma.rpgSystem.findUnique({ where: { id: input.systemId } }))) {
      throw new AppError(422, 'Sistema não encontrado', 'validation_error')
    }

    const campaign = await prisma.campaign.create({
      data: {
        ...input,
        ownerId: req.user.sub,
        inviteCode: generateInviteCode(),
        // O dono entra como membro com papel `gm` (docs/06 §3).
        members: { create: { userId: req.user.sub, role: 'gm' } },
      },
      include: LIST_INCLUDE,
    })
    return reply.status(201).send(await toCampaignJson(campaign, req.user.sub, true))
  })

  // RF-C04: entrar por código. Rota separada de /campaigns/:id — declarada antes por clareza.
  app.post('/campaigns/join', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req) => {
    const { inviteCode } = JoinCampaignInput.parse(req.body)
    const userId = req.user.sub
    const campaign = await prisma.campaign.findUnique({ where: { inviteCode }, include: LIST_INCLUDE })
    if (!campaign) throw new AppError(404, 'Código de convite inválido.', 'not_found')
    if (campaign.members.some((m) => m.userId === userId)) {
      throw new AppError(422, 'Você já faz parte desta campanha.', 'already_member')
    }
    if (campaign.status === 'archived') {
      throw new AppError(422, 'Esta campanha está arquivada.', 'archived')
    }
    const players = campaign.members.filter((m) => m.role === 'player').length
    if (campaign.maxPlayers !== null && players >= campaign.maxPlayers) {
      throw new AppError(422, 'Esta campanha está cheia.', 'full')
    }

    await prisma.campaignMember.create({ data: { campaignId: campaign.id, userId, role: 'player' } })
    const joined = await prisma.campaign.findUniqueOrThrow({ where: { id: campaign.id }, include: LIST_INCLUDE })
    return toCampaignJson(joined, userId, true)
  })

  app.get<{ Params: { id: string } }>('/campaigns/:id', async (req) => {
    const { campaign } = await loadAccess(req.params.id, req.user.sub)
    return toCampaignJson(campaign, req.user.sub, true)
  })

  app.patch<{ Params: { id: string } }>('/campaigns/:id', async (req) => {
    const access = await loadAccess(req.params.id, req.user.sub)
    assertGM(access) // RN-01: editar é ação estrutural; vale inclusive em campanha arquivada (RF-C07)
    const input = CampaignUpdate.parse(req.body)

    const updated = await prisma.campaign.update({
      where: { id: access.campaign.id },
      data: input,
      include: LIST_INCLUDE,
    })
    return toCampaignJson(updated, req.user.sub, true)
  })

  // RF-C06 / C14: FKs `onDelete: Cascade` levam sessões, cenas, personagens e importações.
  app.delete<{ Params: { id: string }; Querystring: { deleteLibrary?: string } }>(
    '/campaigns/:id',
    async (req, reply) => {
      const access = await loadAccess(req.params.id, req.user.sub)
      assertGM(access)
      const { id, privateLibraryId } = access.campaign

      await prisma.$transaction(async (tx) => {
        await tx.campaign.delete({ where: { id } })
        if (req.query.deleteLibrary === 'true' && privateLibraryId) {
          await tx.library.delete({ where: { id: privateLibraryId } })
        }
      })
      return reply.status(204).send()
    },
  )

  // RF-C05: jogador sai; o dono não.
  app.delete<{ Params: { id: string } }>('/campaigns/:id/leave', async (req, reply) => {
    const access = await loadAccess(req.params.id, req.user.sub)
    if (access.isOwner) {
      throw new AppError(422, 'O dono não pode sair da própria campanha.', 'owner_cannot_leave')
    }

    // Sair leva junto o personagem do jogador nesta campanha; ficar seria um órfão sem dono presente.
    await prisma.$transaction([
      prisma.campaignCharacter.deleteMany({ where: { campaignId: access.campaign.id, ownerId: req.user.sub } }),
      prisma.campaignMember.delete({
        where: { campaignId_userId: { campaignId: access.campaign.id, userId: req.user.sub } },
      }),
    ])
    return reply.status(204).send()
  })
}

export default campaignsRoutes
