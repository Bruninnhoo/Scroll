import type { Campaign, CampaignMember, Session, User } from '@prisma/client'
import { randomInt } from 'node:crypto'
import { AppError } from '../../lib/errors.js'
import { prisma } from '../../lib/prisma.js'
import { presignGet } from '../../lib/r2.js'

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

/** RF-C01: 8 alfanuméricos maiúsculos. */
export function generateInviteCode() {
  let code = ''
  for (let i = 0; i < 8; i++) code += ALPHABET[randomInt(ALPHABET.length)]
  return code
}

export type CampaignAccess = {
  campaign: Campaign & { system: { name: string }; members: (CampaignMember & { user: User })[] }
  isOwner: boolean
}

/**
 * RN-01: escrita em campanha exige participação; ações estruturais exigem o dono.
 * Quem não participa recebe 403 — a existência da campanha não é segredo (o código de convite é).
 */
export async function loadAccess(campaignId: string, userId: string): Promise<CampaignAccess> {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { system: true, members: { include: { user: true }, orderBy: { joinedAt: 'asc' } } },
  })
  if (!campaign) throw new AppError(404, 'Campanha não encontrada', 'not_found')

  const isOwner = campaign.ownerId === userId
  if (!isOwner && !campaign.members.some((m) => m.userId === userId)) {
    throw new AppError(403, 'Você não pertence a esta campanha.', 'forbidden')
  }
  return { campaign, isOwner }
}

export function assertGM(access: CampaignAccess, message = 'Apenas o mestre pode realizar esta ação.') {
  if (!access.isOwner) throw new AppError(403, message, 'forbidden')
}

/** RN-02: `finished` e `archived` são somente leitura. */
export function assertWritable(access: CampaignAccess) {
  const { status } = access.campaign
  if (status === 'finished' || status === 'archived') {
    throw new AppError(422, 'Esta campanha está em modo somente leitura.', 'read_only')
  }
}

type CampaignRow = Campaign & {
  system?: { name: string } | null
  members?: (CampaignMember & { user?: User | null })[]
  sessions?: Session[]
}

/** Sessão em andamento; senão a agendada mais próxima (sem data por último). */
export function pickNextSession(sessions: Session[]) {
  const active = sessions.find((s) => s.status === 'active')
  if (active) return active
  const at = (s: Session) => s.scheduledAt?.getTime() ?? Infinity
  return [...sessions].filter((s) => s.status === 'scheduled').sort((a, b) => at(a) - at(b) || a.sessionNumber - b.sessionNumber)[0] ?? null
}

/**
 * `memberCount` conta só jogadores (o dono entra na tabela com `role: 'gm'`),
 * preservando a semântica de `maxPlayers` do sistema antigo.
 */
export async function toCampaignJson(campaign: CampaignRow, userId: string, detail = false) {
  const isOwner = campaign.ownerId === userId
  const members = campaign.members ?? []

  const json: Record<string, unknown> = {
    id: campaign.id,
    name: campaign.name,
    description: campaign.description,
    systemId: campaign.systemId,
    systemName: campaign.system?.name ?? null,
    ownerId: campaign.ownerId,
    // C7: só o Mestre vê o código de convite.
    inviteCode: isOwner ? campaign.inviteCode : null,
    status: campaign.status,
    maxPlayers: campaign.maxPlayers,
    coverImageKey: campaign.coverImageKey,
    coverImageUrl: await presignGet(campaign.coverImageKey),
    tags: campaign.tags,
    memberCount: members.filter((m) => m.role === 'player').length,
    isOwner,
    createdAt: campaign.createdAt,
    updatedAt: campaign.updatedAt,
  }

  // Só a lista inclui sessões: o início e os cards mostram a mesa, não contagens.
  if (campaign.sessions) {
    const next = pickNextSession(campaign.sessions)
    json.nextSession = next
      ? { id: next.id, sessionNumber: next.sessionNumber, title: next.title, status: next.status, scheduledAt: next.scheduledAt }
      : null
    json.players = await Promise.all(
      members
        .filter((m) => m.role === 'player')
        .slice(0, 6)
        .map(async (m) => ({ id: m.userId, username: m.user?.username ?? null, avatarUrl: await presignGet(m.user?.avatarKey) })),
    )
  }

  if (detail) {
    json.members = await Promise.all(
      members.map(async (m) => ({
        id: m.userId,
        username: m.user?.username ?? null,
        avatarUrl: await presignGet(m.user?.avatarKey),
        role: m.role,
        memberSince: m.joinedAt,
      })),
    )
    const owner = members.find((m) => m.userId === campaign.ownerId)?.user
    json.owner = owner
      ? { id: owner.id, username: owner.username, avatarUrl: await presignGet(owner.avatarKey) }
      : null
  }

  return json
}
