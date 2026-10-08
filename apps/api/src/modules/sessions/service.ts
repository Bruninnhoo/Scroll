import type { Session, SessionAttendee } from '@prisma/client'
import { AppError } from '../../lib/errors.js'
import { prisma } from '../../lib/prisma.js'
import { presignGet } from '../../lib/r2.js'
import type { CampaignAccess } from '../campaigns/service.js'

export async function loadSession(campaignId: string, id: string) {
  const session = await prisma.session.findUnique({ where: { id }, include: { attendees: true } })
  if (!session || session.campaignId !== campaignId) {
    throw new AppError(404, 'Sessão não encontrada.', 'not_found')
  }
  return session
}

/** doc 02 §2.7. Participantes vêm dos membros da campanha já carregados no `access`, Mestre primeiro. */
export async function toSessionJson(
  session: Session & { attendees: SessionAttendee[] },
  access: CampaignAccess,
  userId: string,
) {
  const memberOf = new Map(access.campaign.members.map((m) => [m.userId, m]))
  const members = session.attendees
    .map((a) => memberOf.get(a.userId))
    .filter((m) => m !== undefined)
    .sort((a, b) => Number(b.role === 'gm') - Number(a.role === 'gm'))

  const { startedAt, endedAt } = session
  return {
    id: session.id,
    campaignId: session.campaignId,
    sessionNumber: session.sessionNumber,
    title: session.title,
    summary: session.summary,
    status: session.status,
    scheduledAt: session.scheduledAt,
    startedAt,
    endedAt,
    durationMin: startedAt && endedAt ? Math.round((endedAt.getTime() - startedAt.getTime()) / 60_000) : null,
    activeSceneId: session.activeSceneId,
    attendeeCount: members.length,
    isAttending: session.attendees.some((a) => a.userId === userId),
    attendees: await Promise.all(
      members.map(async (m) => ({
        id: m.userId,
        username: m.user.username,
        avatarUrl: await presignGet(m.user.avatarKey),
        isGm: m.role === 'gm',
      })),
    ),
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  }
}
