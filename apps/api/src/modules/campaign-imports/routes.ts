import { CampaignImportInput, ImportLibraryInput, ImportUpdate } from '@scrollforge/shared'
import type { FastifyPluginAsync } from 'fastify'
import { AppError } from '../../lib/errors.js'
import { prisma } from '../../lib/prisma.js'
import { assertGM, assertWritable, loadAccess } from '../campaigns/service.js'
import { CONTENT, CONTENT_TYPES, includeFor, loadLibrary } from '../libraries/service.js'
import { removeImports, runImport, toImportEntries, type Selection } from './service.js'

const campaignImportsRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)

  /** C9: importar e remover são ações estruturais — só o Mestre, e só fora do modo leitura. */
  async function gmAccess(campaignId: string, userId: string) {
    const access = await loadAccess(campaignId, userId)
    assertGM(access)
    assertWritable(access)
    return access
  }

  app.get<{ Params: { id: string } }>('/campaigns/:id/imports', async (req) => {
    await loadAccess(req.params.id, req.user.sub)
    const imports = await prisma.campaignImport.findMany({
      where: { campaignId: req.params.id },
      orderBy: { createdAt: 'asc' },
    })
    return toImportEntries(imports)
  })

  // RF-M04 / RN-14: item único; o conteúdo precisa ser público (e a biblioteca, visível).
  app.post<{ Params: { id: string } }>('/campaigns/:id/import', async (req, reply) => {
    const access = await gmAccess(req.params.id, req.user.sub)
    const { contentType, contentId, customName, overrides } = CampaignImportInput.parse(req.body)

    const row = await CONTENT[contentType].delegate().findUnique({
      where: { id: contentId },
      include: includeFor(contentType),
    })
    if (!row || row.visibility !== 'public') {
      throw new AppError(404, 'Conteúdo não encontrado.', 'not_found')
    }
    await loadLibrary(row.libraryId as string, req.user.sub)

    const result = await runImport(
      access.campaign,
      req.user.sub,
      [{ type: contentType, row: row as Selection['row'] }],
      'direct',
      { customName, overrides },
    )
    if (!result.importedCount) {
      throw new AppError(422, 'Este conteúdo já foi importado nesta campanha.', 'duplicate')
    }
    return reply.status(201).send((await toImportEntries(result.entries))[0])
  })

  // RF-M01/M03: biblioteca inteira ou seleção; o que já está importado é ignorado (RN-15).
  app.post<{ Params: { id: string } }>('/campaigns/:id/import-library', async (req) => {
    const access = await gmAccess(req.params.id, req.user.sub)
    const { libraryId, mode, itemIds } = ImportLibraryInput.parse(req.body)
    const { library } = await loadLibrary(libraryId, req.user.sub)

    const selections: Selection[] = []
    for (const type of CONTENT_TYPES) {
      const wanted = itemIds.filter((i) => i.type === type).map((i) => i.id)
      if (mode === 'partial' && !wanted.length) continue

      const rows = await CONTENT[type].delegate().findMany({
        where: {
          libraryId: library.id,
          sourceId: null, // cópias de outra campanha não viajam
          ...(mode === 'partial' ? { id: { in: wanted } } : {}),
        },
        include: includeFor(type),
      })
      for (const row of rows) selections.push({ type, row: row as Selection['row'] })
    }

    const { importedCount, privateLibraryId } = await runImport(
      access.campaign,
      req.user.sub,
      selections,
      mode,
    )
    return { importedCount, privateLibraryId }
  })

  async function loadImport(campaignId: string, importId: string) {
    const imp = await prisma.campaignImport.findUnique({ where: { id: importId } })
    if (!imp || imp.campaignId !== campaignId) {
      throw new AppError(404, 'Importação não encontrada.', 'not_found')
    }
    return imp
  }

  // RF-M06: marcar item inicial (só faz sentido para itens).
  app.patch<{ Params: { id: string; importId: string } }>(
    '/campaigns/:id/imports/:importId',
    async (req) => {
      await gmAccess(req.params.id, req.user.sub)
      const imp = await loadImport(req.params.id, req.params.importId)
      const input = ImportUpdate.parse(req.body)
      if (input.starter && imp.contentType !== 'item') {
        throw new AppError(422, 'Apenas itens podem ser marcados como iniciais.', 'not_an_item')
      }

      const updated = await prisma.campaignImport.update({ where: { id: imp.id }, data: input })
      return (await toImportEntries([updated]))[0]
    },
  )

  // Declarada antes de `/imports/:importId` para não ser capturada por ela.
  app.delete<{ Params: { id: string; libraryId: string } }>(
    '/campaigns/:id/imports/by-library/:libraryId',
    async (req) => {
      const access = await gmAccess(req.params.id, req.user.sub)
      const imports = await prisma.campaignImport.findMany({
        where: { campaignId: access.campaign.id, libraryId: req.params.libraryId },
      })
      if (!imports.length) {
        throw new AppError(404, 'Nenhum item encontrado para esta biblioteca.', 'not_found')
      }
      return { removedCount: await removeImports(access.campaign, imports) }
    },
  )

  app.delete<{ Params: { id: string; importId: string } }>(
    '/campaigns/:id/imports/:importId',
    async (req, reply) => {
      const access = await gmAccess(req.params.id, req.user.sub)
      const imp = await loadImport(access.campaign.id, req.params.importId)
      await removeImports(access.campaign, [imp])
      return reply.status(204).send()
    },
  )
}

export default campaignImportsRoutes
