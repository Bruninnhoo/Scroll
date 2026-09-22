import { Prisma } from '@prisma/client'
import { LoginInput, RegisterInput } from '@scrollforge/shared'
import argon2 from 'argon2'
import type { FastifyPluginAsync } from 'fastify'
import { AppError } from '../../lib/errors.js'
import { prisma } from '../../lib/prisma.js'
import { toUserJson, uniqueFieldMessage } from '../users/service.js'

const authRoutes: FastifyPluginAsync = async (app) => {
  // RN-17: login 10/min/IP.
  app.post('/auth/login', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req) => {
    const { email, password } = LoginInput.parse(req.body)
    const user = await prisma.user.findUnique({ where: { email } })
    if (!user || !(await argon2.verify(user.passwordHash, password))) {
      throw new AppError(401, 'Email ou senha inválidos', 'invalid_credentials')
    }
    return { token: app.jwt.sign({ sub: user.id }), user: await toUserJson(user) }
  })

  // RF-A01/RN-11: registro exige convite válido e não expirado. RN-17: 5/h/IP.
  app.post('/users', { config: { rateLimit: { max: 5, timeWindow: '1 hour' } } }, async (req, reply) => {
    const { inviteCode, password, ...data } = RegisterInput.parse(req.body)
    const invite = await prisma.inviteCode.findUnique({ where: { code: inviteCode.toUpperCase() } })
    if (!invite) throw new AppError(422, 'Código de convite inválido', 'invalid_invite_code')
    if (invite.expiresAt.getTime() <= Date.now()) {
      throw new AppError(422, 'Código de convite expirou. Peça um novo ao seu convidador.', 'expired_invite_code')
    }

    const passwordHash = await argon2.hash(password)
    try {
      const user = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: { ...data, passwordHash, invitedById: invite.creatorId, inviteCodeUsed: invite.code },
        })
        await tx.inviteCode.update({ where: { id: invite.id }, data: { usesCount: { increment: 1 } } })
        return created
      })
      return reply.status(201).send({ token: app.jwt.sign({ sub: user.id }), user: await toUserJson(user) })
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new AppError(422, uniqueFieldMessage(err.meta?.target), 'duplicate')
      }
      throw err
    }
  })
}

export default authRoutes
