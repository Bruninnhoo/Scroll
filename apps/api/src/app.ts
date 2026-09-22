import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import Fastify from 'fastify'
import { registerErrorHandler } from './lib/errors.js'
import auth from './plugins/auth.js'

export async function buildApp() {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' })

  await app.register(helmet)
  await app.register(cors, { origin: process.env.CORS_ORIGIN?.split(',') ?? true })
  await app.register(rateLimit, { max: 300, timeWindow: '1 minute' })
  await app.register(auth)
  registerErrorHandler(app)

  app.get('/health', async () => ({ ok: true, uptime: process.uptime() }))

  return app
}
