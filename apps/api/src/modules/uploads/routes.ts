import { PresignInput } from '@scrollforge/shared'
import type { FastifyPluginAsync } from 'fastify'
import { buildKey, presignPut } from '../../lib/r2.js'

const uploadsRoutes: FastifyPluginAsync = async (app) => {
  // RF-U01: o servidor só assina; o binário vai direto do navegador para o R2.
  app.post('/uploads/presign', { preHandler: app.requireUser }, async (req) => {
    const { filename, contentType, subfolder, existingKey } = PresignInput.parse(req.body)
    // RF-U04: substituição in-place reaproveita a chave, desde que seja da subpasta pedida.
    const key = existingKey?.startsWith(`${subfolder}/`) ? existingKey : buildKey(subfolder, filename)
    return { key, uploadUrl: await presignPut(key, contentType) }
  })
}

export default uploadsRoutes
