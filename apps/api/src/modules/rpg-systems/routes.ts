import type { FastifyPluginAsync } from 'fastify'
import { prisma } from '../../lib/prisma.js'

// RF-S01: leitura pública, sem token.
const rpgSystemsRoutes: FastifyPluginAsync = async (app) => {
  app.get('/rpg-systems', async () =>
    prisma.rpgSystem.findMany({
      orderBy: { name: 'asc' },
      include: {
        attributeDefinitions: {
          orderBy: { position: 'asc' },
          omit: { id: true, systemId: true },
        },
      },
    }),
  )
}

export default rpgSystemsRoutes
