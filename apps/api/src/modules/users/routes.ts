import { Prisma } from '@prisma/client'
import { UpdateUserInput } from '@scrollforge/shared'
import argon2 from 'argon2'
import type { FastifyPluginAsync } from 'fastify'
import { AppError } from '../../lib/errors.js'
import { prisma } from '../../lib/prisma.js'
import { toUserJson, uniqueFieldMessage } from './service.js'

const usersRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)

  app.get('/users/me', async (req) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user.sub } })
    return toUserJson(user)
  })

  app.patch('/users/me', async (req) => {
    const { currentPassword, password, ...rest } = UpdateUserInput.parse(req.body)
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user.sub } })

    // RN-10: trocar email ou senha exige a senha atual.
    if (rest.email !== undefined || password !== undefined) {
      if (!currentPassword || !(await argon2.verify(user.passwordHash, currentPassword))) {
        throw new AppError(401, 'Senha atual incorreta.', 'invalid_password')
      }
    }

    try {
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: { ...rest, ...(password ? { passwordHash: await argon2.hash(password) } : {}) },
      })
      return await toUserJson(updated)
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new AppError(422, uniqueFieldMessage(err.meta?.target), 'duplicate')
      }
      throw err
    }
  })

  // RF-A06: cascata inteira vem das FKs onDelete: Cascade do schema.
  app.delete('/users/me', async (req, reply) => {
    await prisma.user.delete({ where: { id: req.user.sub } })
    return reply.status(204).send()
  })
}

export default usersRoutes
