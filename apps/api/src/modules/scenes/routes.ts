import { Prisma, type Scene, type SceneToken } from '@prisma/client'
import { SceneInput, SceneTokenInput, SceneTokenUpdate, SceneUpdate } from '@scrollforge/shared'
import type { FastifyPluginAsync } from 'fastify'
import { AppError } from '../../lib/errors.js'
import { json, prisma } from '../../lib/prisma.js'
import { presignGet } from '../../lib/r2.js'
import { assertGM, assertWritable, loadAccess } from '../campaigns/service.js'
import { loadSession } from '../sessions/service.js'

const withTokens = { tokens: { orderBy: { id: 'asc' } } } as const

async function toTokenJson({ sceneId: _, ...token }: SceneToken) {
  return { ...token, thumbnailUrl: await presignGet(token.thumbnailKey) }
}

async function toSceneJson(scene: Scene & { tokens: SceneToken[] }) {
  const { tokens, ...rest } = scene
  return {
    ...rest,
    mapImageUrl: await presignGet(scene.mapImageKey),
    tokens: await Promise.all(tokens.map(toTokenJson)),
  }
}

/** Colunas de `scene_tokens` a partir do input validado (`combatState` é jsonb). */
function tokenData<T extends Pick<Partial<SceneTokenInput>, 'combatState'>>({ combatState, ...rest }: T) {
  if (combatState === undefined) return rest
  return { ...rest, combatState: combatState ? json(combatState) : Prisma.DbNull }
}

/**
 * `SceneActivationService` (doc 07 §1.5): desativa a cena atual, copia para a alvo os tokens de
 * jogador que ela ainda não tem — no ponto de spawn — e grava a alvo como cena ativa da sessão.
 */
async function activateScene(tx: Prisma.TransactionClient, target: Scene) {
  const current = await tx.scene.findFirst({
    where: { sessionId: target.sessionId, isActive: true, id: { not: target.id } },
    include: { tokens: { where: { type: 'player', characterId: { not: null } } } },
  })
  if (current) {
    await tx.scene.update({ where: { id: current.id }, data: { isActive: false } })
    const present = await tx.sceneToken.findMany({
      where: { sceneId: target.id, characterId: { not: null } },
      select: { characterId: true },
    })
    const have = new Set(present.map((t) => t.characterId))
    await tx.sceneToken.createMany({
      data: current.tokens
        .filter((t) => !have.has(t.characterId))
        .map(({ id: _id, sceneId: _sceneId, combatState, ...t }) => ({
          ...t,
          ...(combatState ? { combatState: json(combatState) } : {}),
          sceneId: target.id,
          x: target.spawnX,
          y: target.spawnY,
        })),
    })
  }
  await tx.session.update({ where: { id: target.sessionId }, data: { activeSceneId: target.id } })
  return tx.scene.update({ where: { id: target.id }, data: { isActive: true }, include: withTokens })
}

type Params = { Params: { cid: string; sid: string } }
type SceneParams = { Params: { cid: string; sid: string; id: string } }
type TokenParams = { Params: { cid: string; sid: string; id: string; tokenId: string } }

const scenesRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)
  const base = '/campaigns/:cid/sessions/:sid/scenes'

  /** C8: leitura exige participante. */
  async function readable(cid: string, sid: string, userId: string) {
    await loadAccess(cid, userId)
    return loadSession(cid, sid)
  }

  /** RN-01/RN-02: escrita de cena e token é do Mestre, fora de campanha somente leitura. */
  async function writable(cid: string, sid: string, userId: string, what: 'cenas' | 'tokens' = 'cenas') {
    const access = await loadAccess(cid, userId)
    assertGM(access, `Apenas o mestre pode gerenciar ${what}.`)
    assertWritable(access)
    return loadSession(cid, sid)
  }

  async function loadScene(sessionId: string, id: string) {
    const scene = await prisma.scene.findUnique({ where: { id }, include: withTokens })
    if (!scene || scene.sessionId !== sessionId) throw new AppError(404, 'Cena não encontrada.', 'not_found')
    return scene
  }

  async function loadToken(sceneId: string, id: string) {
    const token = await prisma.sceneToken.findUnique({ where: { id } })
    if (!token || token.sceneId !== sceneId) throw new AppError(404, 'Token não encontrado.', 'not_found')
    return token
  }

  app.get<Params>(base, async (req) => {
    const session = await readable(req.params.cid, req.params.sid, req.user.sub)
    const scenes = await prisma.scene.findMany({
      where: { sessionId: session.id },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      include: withTokens,
    })
    return Promise.all(scenes.map(toSceneJson))
  })

  app.get<SceneParams>(`${base}/:id`, async (req) => {
    const session = await readable(req.params.cid, req.params.sid, req.user.sub)
    return toSceneJson(await loadScene(session.id, req.params.id))
  })

  // RF-T04: nome padrão "Cena N"; a primeira cena da sessão já nasce ativa.
  app.post<Params>(base, async (req, reply) => {
    const session = await writable(req.params.cid, req.params.sid, req.user.sub)
    const { settings, ...input } = SceneInput.parse(req.body)

    const scene = await prisma.$transaction(async (tx) => {
      const count = await tx.scene.count({ where: { sessionId: session.id } })
      const created = await tx.scene.create({
        data: {
          ...input,
          name: input.name ?? `Cena ${count + 1}`,
          position: count,
          settings: json(settings ?? {}),
          sessionId: session.id,
          campaignId: session.campaignId,
        },
      })
      return count === 0 ? activateScene(tx, created) : { ...created, tokens: [] }
    })
    return reply.status(201).send(await toSceneJson(scene))
  })

  // `settings` faz merge; `tokens` substitui a lista inteira da cena.
  app.patch<SceneParams>(`${base}/:id`, async (req) => {
    const session = await writable(req.params.cid, req.params.sid, req.user.sub)
    const scene = await loadScene(session.id, req.params.id)
    const { settings, tokens, ...rest } = SceneUpdate.parse(req.body)

    const updated = await prisma.$transaction(async (tx) => {
      if (tokens) {
        await tx.sceneToken.deleteMany({ where: { sceneId: scene.id } })
        await tx.sceneToken.createMany({ data: tokens.map((t) => ({ ...tokenData(t), sceneId: scene.id })) })
      }
      return tx.scene.update({
        where: { id: scene.id },
        data: {
          ...rest,
          ...(settings ? { settings: json({ ...(scene.settings as object), ...settings }) } : {}),
        },
        include: withTokens,
      })
    })
    return toSceneJson(updated)
  })

  // RN-07: a cena ativa não pode ser excluída.
  app.delete<SceneParams>(`${base}/:id`, async (req, reply) => {
    const session = await writable(req.params.cid, req.params.sid, req.user.sub)
    const scene = await loadScene(session.id, req.params.id)
    if (scene.isActive) {
      throw new AppError(422, 'Não é possível deletar a cena ativa. Ative outra cena primeiro.', 'active_scene')
    }
    await prisma.scene.delete({ where: { id: scene.id } })
    return reply.status(204).send()
  })

  app.post<SceneParams>(`${base}/:id/activate`, async (req) => {
    const session = await writable(req.params.cid, req.params.sid, req.user.sub)
    const scene = await loadScene(session.id, req.params.id)
    return toSceneJson(await prisma.$transaction((tx) => activateScene(tx, scene)))
  })

  app.post<SceneParams>(`${base}/:id/tokens`, async (req, reply) => {
    const session = await writable(req.params.cid, req.params.sid, req.user.sub, 'tokens')
    const scene = await loadScene(session.id, req.params.id)
    const token = await prisma.sceneToken.create({
      data: { ...tokenData(SceneTokenInput.parse(req.body)), sceneId: scene.id },
    })
    return reply.status(201).send(await toTokenJson(token))
  })

  app.patch<TokenParams>(`${base}/:id/tokens/:tokenId`, async (req) => {
    const session = await writable(req.params.cid, req.params.sid, req.user.sub, 'tokens')
    const scene = await loadScene(session.id, req.params.id)
    const token = await loadToken(scene.id, req.params.tokenId)
    const updated = await prisma.sceneToken.update({
      where: { id: token.id },
      data: tokenData(SceneTokenUpdate.parse(req.body)),
    })
    return toTokenJson(updated)
  })

  app.delete<TokenParams>(`${base}/:id/tokens/:tokenId`, async (req, reply) => {
    const session = await writable(req.params.cid, req.params.sid, req.user.sub, 'tokens')
    const scene = await loadScene(session.id, req.params.id)
    const token = await loadToken(scene.id, req.params.tokenId)
    await prisma.sceneToken.delete({ where: { id: token.id } })
    return reply.status(204).send()
  })
}

export default scenesRoutes
