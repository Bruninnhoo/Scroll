import { JournalInput, JournalUpdate } from '@scrollforge/shared'
import type { FastifyPluginAsync } from 'fastify'
import { AppError } from '../../lib/errors.js'
import { prisma } from '../../lib/prisma.js'
import { assertWritable, loadAccess } from '../campaigns/service.js'
import { loadOwnCharacter } from '../inventory/routes.js'

const journalRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)
  const base = '/campaigns/:cid/characters/:id/journal'

  /** RN-09/RF-I05: o Mestre lê o diário, mas só o dono escreve. */
  async function loadForWrite(cid: string, id: string, userId: string) {
    const access = await loadAccess(cid, userId)
    assertWritable(access)
    const { character, isMine } = await loadOwnCharacter(cid, id, access, userId)
    if (!isMine) throw new AppError(403, 'Apenas o dono da ficha pode editar o diário.', 'forbidden')
    return character
  }

  // RF-I04: fixadas primeiro, depois por atualização mais recente.
  app.get<{ Params: { cid: string; id: string } }>(base, async (req) => {
    const access = await loadAccess(req.params.cid, req.user.sub)
    const { character } = await loadOwnCharacter(req.params.cid, req.params.id, access, req.user.sub)
    return prisma.journalNote.findMany({
      where: { characterId: character.id },
      orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }],
    })
  })

  app.post<{ Params: { cid: string; id: string } }>(base, async (req, reply) => {
    const character = await loadForWrite(req.params.cid, req.params.id, req.user.sub)
    const input = JournalInput.parse(req.body)
    const note = await prisma.journalNote.create({ data: { ...input, characterId: character.id } })
    return reply.status(201).send(note)
  })

  app.patch<{ Params: { cid: string; id: string; noteId: string } }>(`${base}/:noteId`, async (req) => {
    const character = await loadForWrite(req.params.cid, req.params.id, req.user.sub)
    const input = JournalUpdate.parse(req.body)

    const { count } = await prisma.journalNote.updateMany({
      where: { id: req.params.noteId, characterId: character.id },
      data: input,
    })
    if (!count) throw new AppError(404, 'Nota não encontrada.', 'not_found')
    return prisma.journalNote.findUniqueOrThrow({ where: { id: req.params.noteId } })
  })

  app.delete<{ Params: { cid: string; id: string; noteId: string } }>(
    `${base}/:noteId`,
    async (req, reply) => {
      const character = await loadForWrite(req.params.cid, req.params.id, req.user.sub)
      const { count } = await prisma.journalNote.deleteMany({
        where: { id: req.params.noteId, characterId: character.id },
      })
      if (!count) throw new AppError(404, 'Nota não encontrada.', 'not_found')
      return reply.status(204).send()
    },
  )
}

export default journalRoutes
