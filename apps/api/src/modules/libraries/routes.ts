import type { Prisma } from '@prisma/client'
import {
  ContentInput,
  ContentQuery,
  ContentUpdate,
  LibraryInput,
  LibraryQuery,
  LibraryUpdate,
  type ContentType,
  type SystemAdaptationInput,
} from '@scrollforge/shared'
import type { FastifyPluginAsync } from 'fastify'
import { AppError } from '../../lib/errors.js'
import { json, prisma } from '../../lib/prisma.js'
import {
  CONTENT,
  CONTENT_TYPES,
  adaptationsWrite,
  includeFor,
  loadLibrary,
  toContentJson,
  contentCounts,
  contentPreviews,
  toLibraryJson,
  validateAdaptations,
} from './service.js'

/** O parse já validou o corpo; aqui só separamos as adaptações do resto das colunas. */
type ParsedContent = Record<string, unknown> & { systemAdaptations?: SystemAdaptationInput[] }

const SORT: Record<string, Prisma.LibraryOrderByWithRelationInput> = {
  newest: { createdAt: 'desc' },
  likes: { likesCount: 'desc' },
  reviews: { reviewsAvg: 'desc' },
  imports: { importsCount: 'desc' },
}

const splitTags = (csv?: string) =>
  csv
    ?.split(',')
    .map((t) => t.trim())
    .filter(Boolean) ?? []

/** Tag é comparada sem diferenciar maiúsculas; o array é `String[]`, então variamos o termo. */
const tagVariants = (tags: string[]) => tags.flatMap((t) => [t, t.toLowerCase(), t.toUpperCase()])

/** RN-13 por item: em biblioteca alheia, conteúdo `private`/`unlisted` não aparece. */
const visibleTo = (isMine: boolean) => (isMine ? {} : { visibility: 'public' as const })

const librariesRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)

  // RF-B05/B06: escopo = próprias (qualquer visibilidade) ∪ públicas. C3: lista paginada.
  app.get('/libraries', async (req) => {
    const q = LibraryQuery.parse(req.query)
    const userId = req.user.sub

    const likedIds =
      q.liked === 'true'
        ? (
            await prisma.marketplaceLike.findMany({
              where: { userId, contentType: 'library' },
              select: { contentId: true },
            })
          ).map((l) => l.contentId)
        : null

    const where: Prisma.LibraryWhereInput = {
      OR: [{ creatorId: userId }, { visibility: 'public' }],
      ...(likedIds ? { id: { in: likedIds } } : {}),
      ...(q.creatorId ? { creatorId: q.creatorId } : {}),
      ...(q.systemId ? { systemId: q.systemId === 'generic' ? null : q.systemId } : {}),
      ...(splitTags(q.tags).length ? { tags: { hasSome: tagVariants(splitTags(q.tags)) } } : {}),
      ...(q.q
        ? {
            AND: [
              {
                OR: [
                  { name: { contains: q.q, mode: 'insensitive' as const } },
                  { description: { contains: q.q, mode: 'insensitive' as const } },
                ],
              },
            ],
          }
        : {}),
    }

    const [total, rows] = await Promise.all([
      prisma.library.count({ where }),
      prisma.library.findMany({
        where,
        orderBy: SORT[q.sort],
        skip: (q.page - 1) * q.perPage,
        take: q.perPage,
        include: { creator: { select: { username: true } } },
      }),
    ])

    const counts = await contentCounts(rows, userId)
    const previews = await contentPreviews(rows, userId)
    const myLikes = new Set(
      (
        await prisma.marketplaceLike.findMany({
          where: { userId, contentType: 'library', contentId: { in: rows.map((r) => r.id) } },
          select: { contentId: true },
        })
      ).map((l) => l.contentId),
    )

    return {
      data: await Promise.all(
        rows.map(async (r) => ({ ...(await toLibraryJson(r, userId, myLikes.has(r.id), counts.get(r.id))), previews: previews.get(r.id) ?? [] })),
      ),
      total,
      page: q.page,
      perPage: q.perPage,
    }
  })

  app.post('/libraries', async (req, reply) => {
    const input = LibraryInput.parse(req.body)
    const library = await prisma.library.create({
      data: { ...input, creatorId: req.user.sub },
      include: { creator: { select: { username: true } } },
    })
    return reply.status(201).send(await toLibraryJson(library, req.user.sub))
  })

  // RF-B09: o detalhe já traz o conteúdo — a UI abre as fichas sem uma chamada por item.
  app.get<{ Params: { id: string } }>('/libraries/:id', async (req) => {
    const { library, isMine } = await loadLibrary(req.params.id, req.user.sub)
    const creator = await prisma.user.findUnique({
      where: { id: library.creatorId },
      select: { username: true },
    })
    const liked = !!(await prisma.marketplaceLike.findUnique({
      where: {
        contentType_contentId_userId: {
          contentType: 'library',
          contentId: library.id,
          userId: req.user.sub,
        },
      },
    }))

    const contents: Record<string, unknown[]> = {}
    for (const type of CONTENT_TYPES) {
      const rows = await CONTENT[type].delegate().findMany({
        where: { libraryId: library.id, ...visibleTo(isMine) },
        orderBy: { name: 'asc' },
        include: includeFor(type),
      })
      contents[CONTENT[type].plural] = await Promise.all(rows.map((r) => toContentJson(type, r)))
    }

    return { ...(await toLibraryJson({ ...library, creator }, req.user.sub, liked)), contents }
  })

  app.patch<{ Params: { id: string } }>('/libraries/:id', async (req) => {
    const { library } = await loadLibrary(req.params.id, req.user.sub, true)
    const input = LibraryUpdate.parse(req.body)
    const updated = await prisma.library.update({
      where: { id: library.id },
      data: input,
      include: { creator: { select: { username: true } } },
    })
    return toLibraryJson(updated, req.user.sub)
  })

  app.delete<{ Params: { id: string } }>('/libraries/:id', async (req, reply) => {
    const { library } = await loadLibrary(req.params.id, req.user.sub, true)
    await prisma.library.delete({ where: { id: library.id } }) // FKs cascateiam o conteúdo
    return reply.status(204).send()
  })

  // RF-B02/B08: mesmo CRUD para criatura, item, magia e mapa.
  for (const type of CONTENT_TYPES) {
    const meta = CONTENT[type]
    const base = `/libraries/:lid/${meta.plural}`

    async function loadContent(lid: string, id: string) {
      const row = await meta.delegate().findUnique({ where: { id }, include: includeFor(type) })
      if (!row || row.libraryId !== lid) throw new AppError(404, meta.notFound, 'not_found')
      return row
    }

    app.get<{ Params: { lid: string } }>(base, async (req) => {
      const { library, isMine } = await loadLibrary(req.params.lid, req.user.sub)
      const q = ContentQuery.parse(req.query)
      const tags = splitTags(q.tags)

      const where = {
        libraryId: library.id,
        ...visibleTo(isMine),
        ...(tags.length ? { tags: { hasSome: tagVariants(tags) } } : {}),
        ...(q.q
          ? {
              OR: [
                { name: { contains: q.q, mode: 'insensitive' as const } },
                { description: { contains: q.q, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      }

      const [total, rows] = await Promise.all([
        meta.delegate().count({ where }),
        meta.delegate().findMany({
          where,
          orderBy: { name: 'asc' },
          skip: (q.page - 1) * q.perPage,
          take: q.perPage,
          include: includeFor(type),
        }),
      ])
      return {
        data: await Promise.all(rows.map((r) => toContentJson(type, r))),
        total,
        page: q.page,
        perPage: q.perPage,
      }
    })

    app.get<{ Params: { lid: string; id: string } }>(`${base}/:id`, async (req) => {
      const { isMine } = await loadLibrary(req.params.lid, req.user.sub)
      const row = await loadContent(req.params.lid, req.params.id)
      if (!isMine && row.visibility !== 'public') throw new AppError(404, meta.notFound, 'not_found')
      return toContentJson(type, row)
    })

    app.post<{ Params: { lid: string } }>(base, async (req, reply) => {
      const { library } = await loadLibrary(req.params.lid, req.user.sub, true)
      const { systemAdaptations, ...input } = ContentInput[type].parse(req.body) as ParsedContent
      await validateAdaptations(type, systemAdaptations)

      const row = await meta.delegate().create({
        data: {
          ...input,
          ...('token' in input ? { token: json(input.token) } : {}),
          libraryId: library.id,
          creatorId: req.user.sub,
          ...adaptationsWrite(type, systemAdaptations, false),
        },
        include: includeFor(type),
      })
      return reply.status(201).send(await toContentJson(type, row))
    })

    app.patch<{ Params: { lid: string; id: string } }>(`${base}/:id`, async (req) => {
      const { library } = await loadLibrary(req.params.lid, req.user.sub, true)
      const existing = await loadContent(library.id, req.params.id)
      const { systemAdaptations, ...input } = ContentUpdate[type].parse(req.body) as ParsedContent
      await validateAdaptations(type, systemAdaptations)

      const row = await meta.delegate().update({
        where: { id: existing.id as string },
        data: {
          ...input,
          ...('token' in input ? { token: json(input.token) } : {}),
          ...adaptationsWrite(type, systemAdaptations, true),
        },
        include: includeFor(type),
      })
      return toContentJson(type, row)
    })

    app.delete<{ Params: { lid: string; id: string } }>(`${base}/:id`, async (req, reply) => {
      const { library } = await loadLibrary(req.params.lid, req.user.sub, true)
      const existing = await loadContent(library.id, req.params.id)
      await meta.delegate().delete({ where: { id: existing.id as string } })
      return reply.status(204).send()
    })
  }
}

export default librariesRoutes
