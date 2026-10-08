import { StatePush } from '@scrollforge/shared'
import type { FastifyPluginAsync } from 'fastify'
import { assertGM, assertWritable, loadAccess } from '../campaigns/service.js'
import { loadSession } from '../sessions/service.js'
import { assertBaseVersion, loadBoard, mutateBoard, room } from './service.js'

type Params = { Params: { cid: string; sid: string } }

const boardRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.requireUser)
  const path = '/campaigns/:cid/sessions/:sid/board-state'

  // C10: sempre 200; sem estado salvo vem o estado vazio com `version: 0`.
  app.get<Params>(path, async (req) => {
    await loadAccess(req.params.cid, req.user.sub)
    const session = await loadSession(req.params.cid, req.params.sid)
    const { state, version, updatedAt } = await loadBoard(session.id)
    return { sessionId: session.id, campaignId: session.campaignId, state, version, updatedAt }
  })

  // C11: mesma regra do `state:push` — só o Mestre, com a versão base atual; a sala é avisada.
  app.put<Params>(path, async (req) => {
    const access = await loadAccess(req.params.cid, req.user.sub)
    assertGM(access, 'Apenas o mestre pode salvar o tabuleiro.')
    assertWritable(access)
    const session = await loadSession(req.params.cid, req.params.sid)
    const { state, baseVersion } = StatePush.parse(req.body)

    const snapshot = await mutateBoard(session.id, session.campaignId, (current) => {
      assertBaseVersion(current, baseVersion)
      return state
    })
    app.board.to(room(session.id)).emit('state:synced', { ...snapshot!, fromUserId: req.user.sub })
    return { sessionId: session.id, campaignId: session.campaignId, ...snapshot! }
  })
}

export default boardRoutes
