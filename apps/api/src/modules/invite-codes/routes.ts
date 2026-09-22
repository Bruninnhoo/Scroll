import { INVITE_CODE_TTL_MS } from '@scrollforge/shared'
import { randomInt } from 'node:crypto'
import type { FastifyPluginAsync } from 'fastify'
import { prisma } from '../../lib/prisma.js'

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

/** RF-A02: INV-XXXXXX. */
function generateCode() {
  let suffix = ''
  for (let i = 0; i < 6; i++) suffix += ALPHABET[randomInt(ALPHABET.length)]
  return `INV-${suffix}`
}

const statusOf = (expiresAt: Date) => (expiresAt.getTime() > Date.now() ? 'active' : 'expired')

const inviteCodesRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)

  app.get('/invite-codes', async (req) => {
    const codes = await prisma.inviteCode.findMany({
      where: { creatorId: req.user.sub },
      orderBy: { createdAt: 'desc' },
    })
    return codes.map((c) => ({ ...c, creatorId: undefined, status: statusOf(c.expiresAt) }))
  })

  app.post('/invite-codes', async (req, reply) => {
    const code = await prisma.inviteCode.create({
      data: {
        code: generateCode(),
        creatorId: req.user.sub,
        expiresAt: new Date(Date.now() + INVITE_CODE_TTL_MS),
      },
    })
    return reply.status(201).send({ ...code, creatorId: undefined, status: statusOf(code.expiresAt) })
  })
}

export default inviteCodesRoutes
