import { SessionInput, SessionUpdate } from '@scrollforge/shared'
import type { FastifyPluginAsync } from 'fastify'
import { AppError } from '../../lib/errors.js'
import { prisma } from '../../lib/prisma.js'
import { ensurePlayerTokens } from '../board/service.js'
import { assertGM, assertWritable, loadAccess } from '../campaigns/service.js'
import { loadSession, toSessionJson } from './service.js'

type Params = { Params: { cid: string; id: string } }

const notActive = () => new AppError(422, 'Sessão não está ativa.', 'session_not_active')

const sessionsRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)
  const base = '/campaigns/:cid/sessions'

  /** RN-01/RN-02: ações estruturais de sessão são do Mestre e não valem em campanha somente leitura. */
  async function gmAccess(cid: string, userId: string) {
    const access = await loadAccess(cid, userId)
    assertGM(access)
    assertWritable(access)
    return access
  }

  app.get<{ Params: { cid: string } }>(base, async (req) => {
    const access = await loadAccess(req.params.cid, req.user.sub)
    const sessions = await prisma.session.findMany({
      where: { campaignId: access.campaign.id },
      orderBy: { sessionNumber: 'asc' },
      include: { attendees: true },
    })
    return Promise.all(sessions.map((s) => toSessionJson(s, access, req.user.sub)))
  })

  app.get<Params>(`${base}/:id`, async (req) => {
    const access = await loadAccess(req.params.cid, req.user.sub)
    return toSessionJson(await loadSession(req.params.cid, req.params.id), access, req.user.sub)
  })

  // RF-Se01/RN-03: número sequencial por campanha; hiato bloqueia criação.
  app.post<{ Params: { cid: string } }>(base, async (req, reply) => {
    const access = await gmAccess(req.params.cid, req.user.sub)
    if (access.campaign.status === 'on_hiatus') {
      throw new AppError(422, 'Esta campanha está em hiato. Não é possível criar novas sessões.', 'on_hiatus')
    }
    const input = SessionInput.parse(req.body)

    // ponytail: dois POSTs simultâneos colidem no unique (campaignId, sessionNumber) e um recebe 500; só o Mestre cria sessões.
    const session = await prisma.$transaction(async (tx) => {
      const { _max } = await tx.session.aggregate({
        where: { campaignId: access.campaign.id },
        _max: { sessionNumber: true },
      })
      return tx.session.create({
        data: { ...input, campaignId: access.campaign.id, sessionNumber: (_max.sessionNumber ?? 0) + 1 },
        include: { attendees: true },
      })
    })
    return reply.status(201).send(await toSessionJson(session, access, req.user.sub))
  })

  app.patch<Params>(`${base}/:id`, async (req) => {
    const access = await gmAccess(req.params.cid, req.user.sub)
    const session = await loadSession(req.params.cid, req.params.id)
    const updated = await prisma.session.update({
      where: { id: session.id },
      data: SessionUpdate.parse(req.body),
      include: { attendees: true },
    })
    return toSessionJson(updated, access, req.user.sub)
  })

  app.delete<Params>(`${base}/:id`, async (req, reply) => {
    await gmAccess(req.params.cid, req.user.sub)
    const session = await loadSession(req.params.cid, req.params.id)
    await prisma.session.delete({ where: { id: session.id } }) // cascata: cenas, tokens, board state
    return reply.status(204).send()
  })

  // RF-Se02/RN-06: só `scheduled` inicia, uma ativa por campanha; garante o token de todo personagem.
  app.patch<Params>(`${base}/:id/start`, async (req) => {
    const access = await gmAccess(req.params.cid, req.user.sub)
    const session = await loadSession(req.params.cid, req.params.id)
    if (session.status !== 'scheduled') throw new AppError(422, 'Sessão já foi iniciada.', 'already_started')
    // ponytail: checagem na aplicação; índice único parcial (campaign_id WHERE status='active') se houver corrida real.
    if (await prisma.session.findFirst({ where: { campaignId: session.campaignId, status: 'active' } })) {
      throw new AppError(422, 'Já existe uma sessão ativa nesta campanha.', 'active_session_exists')
    }

    const updated = await prisma.session.update({
      where: { id: session.id },
      data: { status: 'active', startedAt: new Date() },
      include: { attendees: true },
    })
    const characters = await prisma.campaignCharacter.findMany({
      where: { campaignId: session.campaignId },
      orderBy: { createdAt: 'asc' },
      include: { template: true },
    })
    await ensurePlayerTokens(app.board, session, characters, req.user.sub)
    return toSessionJson(updated, access, req.user.sub)
  })

  app.patch<Params>(`${base}/:id/end`, async (req) => {
    const access = await gmAccess(req.params.cid, req.user.sub)
    const session = await loadSession(req.params.cid, req.params.id)
    if (session.status !== 'active') throw notActive()
    const updated = await prisma.session.update({
      where: { id: session.id },
      data: { status: 'ended', endedAt: new Date() },
      include: { attendees: true },
    })
    return toSessionJson(updated, access, req.user.sub)
  })

  // RF-Se03: participante entra na sessão ativa e tem o token do seu personagem garantido.
  app.patch<Params>(`${base}/:id/join`, async (req) => {
    const access = await loadAccess(req.params.cid, req.user.sub)
    const session = await loadSession(req.params.cid, req.params.id)
    if (session.status !== 'active') throw notActive()

    await prisma.sessionAttendee.createMany({
      data: { sessionId: session.id, userId: req.user.sub },
      skipDuplicates: true,
    })
    const character = await prisma.campaignCharacter.findUnique({
      where: { campaignId_ownerId: { campaignId: session.campaignId, ownerId: req.user.sub } },
      include: { template: true },
    })
    if (character) await ensurePlayerTokens(app.board, session, [character], req.user.sub)
    return toSessionJson(await loadSession(req.params.cid, session.id), access, req.user.sub)
  })

  app.patch<Params>(`${base}/:id/leave`, async (req) => {
    const access = await loadAccess(req.params.cid, req.user.sub)
    const session = await loadSession(req.params.cid, req.params.id)
    await prisma.sessionAttendee.deleteMany({ where: { sessionId: session.id, userId: req.user.sub } })
    return toSessionJson(await loadSession(req.params.cid, session.id), access, req.user.sub)
  })
}

export default sessionsRoutes
