import './lib/env.js'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import Fastify from 'fastify'
import { registerErrorHandler } from './lib/errors.js'
import authRoutes from './modules/auth/routes.js'
import boardRoutes from './modules/board/routes.js'
import boardSocket from './modules/board/socket.js'
import campaignCharactersRoutes from './modules/campaign-characters/routes.js'
import campaignImportsRoutes from './modules/campaign-imports/routes.js'
import campaignsRoutes from './modules/campaigns/routes.js'
import characterTemplatesRoutes from './modules/character-templates/routes.js'
import inventoryRoutes from './modules/inventory/routes.js'
import inviteCodesRoutes from './modules/invite-codes/routes.js'
import journalRoutes from './modules/journal/routes.js'
import librariesRoutes from './modules/libraries/routes.js'
import marketplaceRoutes from './modules/marketplace/routes.js'
import rpgSystemsRoutes from './modules/rpg-systems/routes.js'
import scenesRoutes from './modules/scenes/routes.js'
import sessionsRoutes from './modules/sessions/routes.js'
import uploadsRoutes from './modules/uploads/routes.js'
import usersRoutes from './modules/users/routes.js'
import auth from './plugins/auth.js'

export async function buildApp() {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' })

  await app.register(helmet)
  await app.register(cors, { origin: process.env.CORS_ORIGIN?.split(',') ?? true })
  // RN-17: 300/min/IP por padrão; login e registro sobrescrevem por rota.
  await app.register(rateLimit, {
    max: 300,
    timeWindow: '1 minute',
    // Testes que não exercitam RN-17 desligam o limite (RATE_LIMIT=off).
    allowList: () => process.env.RATE_LIMIT === 'off',
  })
  await app.register(auth)
  await app.register(boardSocket) // C11: Socket.IO /board no mesmo servidor
  registerErrorHandler(app)

  app.get('/health', async () => ({ ok: true, uptime: process.uptime() }))

  await app.register(
    async (api) => {
      await api.register(authRoutes)
      await api.register(usersRoutes)
      await api.register(inviteCodesRoutes)
      await api.register(rpgSystemsRoutes)
      await api.register(characterTemplatesRoutes)
      await api.register(campaignsRoutes)
      await api.register(campaignCharactersRoutes)
      await api.register(campaignImportsRoutes)
      await api.register(inventoryRoutes)
      await api.register(journalRoutes)
      await api.register(sessionsRoutes)
      await api.register(scenesRoutes)
      await api.register(boardRoutes)
      await api.register(librariesRoutes)
      await api.register(marketplaceRoutes)
      await api.register(uploadsRoutes)
    },
    { prefix: '/api/v1' },
  )

  return app
}
