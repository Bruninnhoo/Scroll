import { CharacterTemplateInput, CharacterTemplateUpdate } from '@scrollforge/shared'
import type { FastifyPluginAsync } from 'fastify'
import { AppError } from '../../lib/errors.js'
import { json, prisma } from '../../lib/prisma.js'
import { assertValidAttributes, toTemplateJson } from './service.js'

const NOT_FOUND = new AppError(404, 'Ficha não encontrada', 'not_found')

const characterTemplatesRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)

  /** C8: ficha só é visível para o dono. */
  async function ownTemplate(id: string, userId: string) {
    const template = await prisma.characterTemplate.findUnique({ where: { id }, include: { system: true } })
    if (!template || template.ownerId !== userId) throw NOT_FOUND
    return template
  }

  app.get('/character-templates', async (req) => {
    const templates = await prisma.characterTemplate.findMany({
      where: { ownerId: req.user.sub },
      orderBy: { createdAt: 'desc' },
      include: { system: true },
    })
    return Promise.all(templates.map(toTemplateJson))
  })

  app.get<{ Params: { id: string } }>('/character-templates/:id', async (req) =>
    toTemplateJson(await ownTemplate(req.params.id, req.user.sub)),
  )

  app.post('/character-templates', async (req, reply) => {
    const input = CharacterTemplateInput.parse(req.body)
    await assertValidAttributes(input.systemId, input.attributeValues)

    const created = await prisma.characterTemplate.create({
      data: { ...input, attributeValues: json(input.attributeValues), token: json(input.token), ownerId: req.user.sub },
      include: { system: true },
    })
    return reply.status(201).send(await toTemplateJson(created))
  })

  app.patch<{ Params: { id: string } }>('/character-templates/:id', async (req) => {
    const current = await ownTemplate(req.params.id, req.user.sub)
    const input = CharacterTemplateUpdate.parse(req.body)

    // RF-F04: trocar o sistema exige os valores do novo sistema no mesmo PATCH.
    const systemId = input.systemId ?? current.systemId
    const attributeValues =
      input.attributeValues ?? (input.systemId ? {} : (current.attributeValues as Record<string, unknown>))
    await assertValidAttributes(systemId, attributeValues)

    const updated = await prisma.characterTemplate.update({
      where: { id: current.id },
      data: { ...input, systemId, attributeValues: json(attributeValues), ...(input.token ? { token: json(input.token) } : {}) },
      include: { system: true },
    })
    return toTemplateJson(updated)
  })

  app.delete<{ Params: { id: string } }>('/character-templates/:id', async (req, reply) => {
    const current = await ownTemplate(req.params.id, req.user.sub)
    await prisma.characterTemplate.delete({ where: { id: current.id } })
    return reply.status(204).send()
  })
}

export default characterTemplatesRoutes
