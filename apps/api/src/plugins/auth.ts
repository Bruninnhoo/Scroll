import jwt from '@fastify/jwt'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import fp from 'fastify-plugin'
import { AppError } from '../lib/errors.js'

declare module 'fastify' {
  interface FastifyInstance {
    requireUser: (req: FastifyRequest, reply: FastifyReply) => Promise<void>
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string }
    user: { sub: string }
  }
}

// JWT de 2h, HS256, mesmo segredo do namespace de socket (docs/03 §4).
const authPlugin: FastifyPluginAsync = async (app) => {
  await app.register(jwt, {
    secret: process.env.JWT_SECRET ?? 'dev-secret-trocar-em-producao',
    sign: { expiresIn: '2h' },
  })

  app.decorate('requireUser', async (req: FastifyRequest) => {
    try {
      await req.jwtVerify()
    } catch {
      throw new AppError(401, 'Não autenticado', 'unauthorized')
    }
  })
}

export default fp(authPlugin, { name: 'auth' })
