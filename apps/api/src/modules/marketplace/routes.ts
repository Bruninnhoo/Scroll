import type { MarketplaceReview, User } from '@prisma/client'
import { LikeInput, ReviewInput, ReviewQuery, ReviewUpdate } from '@scrollforge/shared'
import type { FastifyPluginAsync } from 'fastify'
import { AppError } from '../../lib/errors.js'
import { prisma } from '../../lib/prisma.js'
import { presignGet } from '../../lib/r2.js'
import { recalcLibraryStats } from '../libraries/service.js'
import { loadLibrary } from '../libraries/service.js'

/** Hoje só biblioteca tem contadores; os outros tipos guardam curtida/avaliação sem agregado. */
const recalc = (contentType: string, contentId: string) =>
  contentType === 'library' ? recalcLibraryStats(contentId) : Promise.resolve()

async function toReviewJson(review: MarketplaceReview & { user?: User | null }) {
  return {
    id: review.id,
    userId: review.userId,
    username: review.user?.username ?? null,
    avatarUrl: await presignGet(review.user?.avatarKey),
    contentType: review.contentType,
    contentId: review.contentId,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  }
}

const marketplaceRoutes: FastifyPluginAsync = async (app) => {
  const auth = { preHandler: app.requireUser }

  // RN-12: uma curtida por usuário por conteúdo (índice único).
  app.post('/marketplace-likes', auth, async (req, reply) => {
    const { contentType, contentId } = LikeInput.parse(req.body)
    // RN-13: não se curte o que não se pode ver.
    if (contentType === 'library') await loadLibrary(contentId, req.user.sub)

    const existing = await prisma.marketplaceLike.findUnique({
      where: { contentType_contentId_userId: { contentType, contentId, userId: req.user.sub } },
    })
    if (existing) throw new AppError(422, 'Você já curtiu este conteúdo.', 'duplicate')

    const like = await prisma.marketplaceLike.create({
      data: { contentType, contentId, userId: req.user.sub },
    })
    await recalc(contentType, contentId)
    return reply.status(201).send(like)
  })

  // O path traz o `contentId`, não o id da curtida — o cliente só conhece o conteúdo.
  app.delete<{ Params: { contentId: string }; Querystring: { contentType?: string } }>(
    '/marketplace-likes/:contentId',
    auth,
    async (req, reply) => {
      const { contentType, contentId } = LikeInput.parse({
        contentType: req.query.contentType,
        contentId: req.params.contentId,
      })
      const { count } = await prisma.marketplaceLike.deleteMany({
        where: { contentType, contentId, userId: req.user.sub },
      })
      if (!count) throw new AppError(404, 'Curtida não encontrada.', 'not_found')

      await recalc(contentType, contentId)
      return reply.status(204).send()
    },
  )

  app.get('/marketplace-reviews', async (req) => {
    const q = ReviewQuery.parse(req.query)
    const where = { contentType: q.contentType, contentId: q.contentId }
    const [total, rows] = await Promise.all([
      prisma.marketplaceReview.count({ where }),
      prisma.marketplaceReview.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.perPage,
        take: q.perPage,
        include: { user: true },
      }),
    ])
    return { data: await Promise.all(rows.map(toReviewJson)), total, page: q.page, perPage: q.perPage }
  })

  app.post('/marketplace-reviews', auth, async (req, reply) => {
    const input = ReviewInput.parse(req.body)
    if (input.contentType === 'library') await loadLibrary(input.contentId, req.user.sub)

    const existing = await prisma.marketplaceReview.findUnique({
      where: {
        contentType_contentId_userId: {
          contentType: input.contentType,
          contentId: input.contentId,
          userId: req.user.sub,
        },
      },
    })
    if (existing) throw new AppError(422, 'Você já avaliou este conteúdo.', 'duplicate')

    const review = await prisma.marketplaceReview.create({
      data: { ...input, comment: input.comment ?? null, userId: req.user.sub },
      include: { user: true },
    })
    await recalc(input.contentType, input.contentId)
    return reply.status(201).send(await toReviewJson(review))
  })

  async function loadOwnReview(id: string, userId: string) {
    const review = await prisma.marketplaceReview.findUnique({ where: { id } })
    if (!review) throw new AppError(404, 'Avaliação não encontrada.', 'not_found')
    if (review.userId !== userId) throw new AppError(403, 'Sem permissão.', 'forbidden')
    return review
  }

  app.patch<{ Params: { id: string } }>('/marketplace-reviews/:id', auth, async (req) => {
    const review = await loadOwnReview(req.params.id, req.user.sub)
    const input = ReviewUpdate.parse(req.body)
    const updated = await prisma.marketplaceReview.update({
      where: { id: review.id },
      data: input,
      include: { user: true },
    })
    await recalc(review.contentType, review.contentId)
    return toReviewJson(updated)
  })

  app.delete<{ Params: { id: string } }>('/marketplace-reviews/:id', auth, async (req, reply) => {
    const review = await loadOwnReview(req.params.id, req.user.sub)
    await prisma.marketplaceReview.delete({ where: { id: review.id } })
    await recalc(review.contentType, review.contentId)
    return reply.status(204).send()
  })
}

export default marketplaceRoutes
