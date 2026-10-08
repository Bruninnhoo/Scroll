// Testes da fase 5 (RF-Se, RF-T; RN-06, RN-07; C10, C11, C16). Exigem Postgres com seed:
//   docker compose up -d && pnpm migrate && pnpm seed
import argon2 from 'argon2'
import type { FastifyInstance } from 'fastify'
import type { AddressInfo } from 'node:net'
import { io, type Socket } from 'socket.io-client'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { buildApp } from '../app.js'
import { prisma } from '../lib/prisma.js'

process.env.RATE_LIMIT = 'off'

const dbUp = await prisma
  .$queryRaw`SELECT 1`.then(
    () => true,
    () => false,
  )
if (!dbUp) console.warn('[sessions.test] banco indisponível — testes pulados')

describe.skipIf(!dbUp)('sessões, cenas e tabuleiro', () => {
  let app: FastifyInstance
  let systemId: string
  let boardUrl: string
  const tag = Math.random().toString(36).slice(2, 8)
  const sockets: Socket[] = []

  const req = (method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, token?: string, body?: unknown) =>
    app.inject({
      method,
      url: `/api/v1${url}`,
      payload: body as object,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    })

  async function seedUser(name: string) {
    const user = await prisma.user.create({
      data: {
        username: `${name}-${tag}`,
        email: `${name}-${tag}@example.com`,
        passwordHash: await argon2.hash('senha12345'),
      },
    })
    return { user, token: app.jwt.sign({ sub: user.id }) }
  }

  /** Mestre com campanha, jogador já membro e com personagem. */
  async function seedTable(name: string) {
    const gm = await seedUser(`${name}-gm`)
    const player = await seedUser(`${name}-player`)
    const campaign = (await req('POST', '/campaigns', gm.token, { name: `Mesa ${tag}`, systemId })).json()
    expect((await req('POST', '/campaigns/join', player.token, { inviteCode: campaign.inviteCode })).statusCode).toBe(200)
    return { gm, player, campaign }
  }

  async function addCharacter(cid: string, token: string, name: string) {
    const template = await req('POST', '/character-templates', token, {
      name,
      systemId,
      attributeValues: {
        name, race: 'Humano', class_name: 'Guerreiro', level: 1, strength: 10, dexterity: 10, constitution: 10,
        intelligence: 10, wisdom: 10, charisma: 10, max_hit_points: 12, armor_class: 14,
      },
    })
    expect(template.statusCode).toBe(201)
    const character = await req('POST', `/campaigns/${cid}/characters`, token, { templateId: template.json().id })
    expect(character.statusCode).toBe(201)
    return character.json()
  }

  const connect = (token?: string) =>
    new Promise<Socket>((resolve, reject) => {
      const socket = io(boardUrl, { auth: token ? { token } : {}, transports: ['websocket'], forceNew: true })
      sockets.push(socket)
      socket.once('connect', () => resolve(socket))
      socket.once('connect_error', reject)
    })
  const next = <T = any>(socket: Socket, event: string) => new Promise<T>((resolve) => socket.once(event, resolve))

  beforeAll(async () => {
    app = await buildApp()
    await app.listen({ port: 0, host: '127.0.0.1' })
    boardUrl = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}/board`
    systemId = (await prisma.rpgSystem.findFirstOrThrow({ where: { slug: 'dnd-5e' } })).id
  })

  afterAll(async () => {
    sockets.forEach((s) => s.disconnect())
    await prisma.user.deleteMany({ where: { email: { endsWith: `-${tag}@example.com` } } })
    await app.close()
    await prisma.$disconnect()
  })

  test('RF-Se01..Se04/RN-03/RN-06: ciclo de vida da sessão', async () => {
    const { gm, player, campaign } = await seedTable('ciclo')
    const base = `/campaigns/${campaign.id}/sessions`

    expect((await req('POST', base, player.token, {})).statusCode).toBe(403)
    const s1 = (await req('POST', base, gm.token, { title: 'Abertura' })).json()
    const s2 = (await req('POST', base, gm.token, {})).json()
    expect([s1.sessionNumber, s2.sessionNumber]).toEqual([1, 2])
    expect(s1.status).toBe('scheduled')

    expect((await req('PATCH', `${base}/${s1.id}/join`, player.token)).json().code).toBe('session_not_active')

    const started = await req('PATCH', `${base}/${s1.id}/start`, gm.token)
    expect(started.json()).toMatchObject({ status: 'active' })
    expect(started.json().startedAt).toBeTruthy()
    expect((await req('PATCH', `${base}/${s1.id}/start`, gm.token)).json().error).toBe('Sessão já foi iniciada.')
    expect((await req('PATCH', `${base}/${s2.id}/start`, gm.token)).json().error).toBe(
      'Já existe uma sessão ativa nesta campanha.',
    )

    await req('PATCH', `${base}/${s1.id}/join`, gm.token)
    const joined = (await req('PATCH', `${base}/${s1.id}/join`, player.token)).json()
    expect(joined.attendeeCount).toBe(2)
    expect(joined.isAttending).toBe(true)
    expect(joined.attendees[0].isGm).toBe(true) // Mestre primeiro

    const left = (await req('PATCH', `${base}/${s1.id}/leave`, player.token)).json()
    expect(left.isAttending).toBe(false)

    const ended = (await req('PATCH', `${base}/${s1.id}/end`, gm.token)).json()
    expect(ended.status).toBe('ended')
    expect(ended.durationMin).toBe(0)
    expect((await req('PATCH', `${base}/${s1.id}/end`, gm.token)).statusCode).toBe(422)

    await req('PATCH', `/campaigns/${campaign.id}`, gm.token, { status: 'on_hiatus' })
    expect((await req('POST', base, gm.token, {})).json().code).toBe('on_hiatus')
    await req('PATCH', `/campaigns/${campaign.id}`, gm.token, { status: 'finished' })
    expect((await req('DELETE', `${base}/${s2.id}`, gm.token)).json().code).toBe('read_only')
  })

  test('RF-Se02/Se03/P03 e C10/C11: tokens de jogador garantidos e PUT com versão base', async () => {
    const { gm, player, campaign } = await seedTable('board')
    const outsider = await seedUser('board-outsider')
    const session = (await req('POST', `/campaigns/${campaign.id}/sessions`, gm.token, {})).json()
    const boardPath = `/campaigns/${campaign.id}/sessions/${session.id}/board-state`

    const empty = await req('GET', boardPath, player.token)
    expect(empty.statusCode).toBe(200)
    expect(empty.json()).toMatchObject({ version: 0, state: { tokens: [] } })
    expect((await req('GET', boardPath, outsider.token)).statusCode).toBe(403)

    // RF-P03: personagem criado com sessão agendada ganha token no tabuleiro dela.
    const character = await addCharacter(campaign.id, player.token, 'Aria')
    const withToken = (await req('GET', boardPath, gm.token)).json()
    expect(withToken.version).toBe(1)
    expect(withToken.state.tokens).toEqual([
      expect.objectContaining({ id: character.id, type: 'player', name: 'Aria', ownerId: player.user.id }),
    ])

    // Iniciar e entrar não duplicam o token (idempotente) nem mexem na versão.
    await req('PATCH', `/campaigns/${campaign.id}/sessions/${session.id}/start`, gm.token)
    await req('PATCH', `/campaigns/${campaign.id}/sessions/${session.id}/join`, player.token)
    expect((await req('GET', boardPath, gm.token)).json()).toMatchObject({ version: 1 })

    const state = { ...withToken.state, mapImageKey: 'maps/x.png' }
    expect((await req('PUT', boardPath, player.token, { state, baseVersion: 1 })).json().error).toBe(
      'Apenas o mestre pode salvar o tabuleiro.',
    )
    const saved = await req('PUT', boardPath, gm.token, { state, baseVersion: 1 })
    expect(saved.json()).toMatchObject({ version: 2, state: { mapImageKey: 'maps/x.png' } })
    const stale = await req('PUT', boardPath, gm.token, { state, baseVersion: 1 })
    expect(stale.statusCode).toBe(409)
    expect(stale.json().code).toBe('version_conflict')
  })

  test('RF-T04/RN-07/C8: cenas, tokens de cena e ativação', async () => {
    const { gm, player, campaign } = await seedTable('cenas')
    const outsider = await seedUser('cenas-outsider')
    const session = (await req('POST', `/campaigns/${campaign.id}/sessions`, gm.token, {})).json()
    const base = `/campaigns/${campaign.id}/sessions/${session.id}/scenes`
    const character = await addCharacter(campaign.id, player.token, 'Bram')

    expect((await req('POST', base, player.token, {})).json().error).toBe('Apenas o mestre pode gerenciar cenas.')
    const first = (await req('POST', base, gm.token, {})).json()
    expect(first).toMatchObject({ name: 'Cena 1', position: 0, isActive: true })
    const second = (
      await req('POST', base, gm.token, { name: 'Caverna', spawnX: 3, spawnY: 4, gridCellSizePx: 50 })
    ).json()
    expect(second).toMatchObject({ name: 'Caverna', position: 1, isActive: false })
    expect((await req('GET', `/campaigns/${campaign.id}/sessions/${session.id}`, gm.token)).json().activeSceneId).toBe(
      first.id,
    )

    expect((await req('GET', base, outsider.token)).statusCode).toBe(403)
    expect((await req('GET', base, player.token)).json()).toHaveLength(2)

    const tokens = `${base}/${first.id}/tokens`
    expect((await req('POST', tokens, player.token, { label: 'x' })).json().error).toBe(
      'Apenas o mestre pode gerenciar tokens.',
    )
    const hero = (
      await req('POST', tokens, gm.token, { type: 'player', label: 'Bram', characterId: character.id, x: 9, y: 9 })
    ).json()
    const goblin = (
      await req('POST', tokens, gm.token, { label: 'Goblin', combatState: { hpCurrent: 7, hpMax: 7 } })
    ).json()
    expect(goblin.combatState).toEqual({ hpCurrent: 7, hpMax: 7 })
    const hurt = (await req('PATCH', `${tokens}/${goblin.id}`, gm.token, { combatState: null })).json()
    expect(hurt.combatState).toBeNull()
    expect((await req('PATCH', `${base}/${second.id}/tokens/${hero.id}`, gm.token, { x: 1 })).statusCode).toBe(404)

    expect((await req('DELETE', `${base}/${first.id}`, gm.token)).json().code).toBe('active_scene')

    // Ativar a Caverna: só o token de jogador vai junto, no ponto de spawn; reativar não duplica.
    const activated = (await req('POST', `${base}/${second.id}/activate`, gm.token)).json()
    expect(activated.isActive).toBe(true)
    expect(activated.tokens).toEqual([expect.objectContaining({ characterId: character.id, x: 3, y: 4 })])
    await req('POST', `${base}/${first.id}/activate`, gm.token)
    const again = (await req('POST', `${base}/${second.id}/activate`, gm.token)).json()
    expect(again.tokens).toHaveLength(1)

    const renamed = (
      await req('PATCH', `${base}/${first.id}`, gm.token, { name: 'Taverna', settings: { lighting: 'dim' }, tokens: [] })
    ).json()
    expect(renamed).toMatchObject({ name: 'Taverna', settings: { lighting: 'dim' }, tokens: [] })
    expect((await req('DELETE', `${base}/${first.id}`, gm.token)).statusCode).toBe(204)
  })

  test('C11/C16: socket /board com Mestre e jogador', async () => {
    const { gm, player, campaign } = await seedTable('socket')
    const outsider = await seedUser('socket-outsider')
    const session = (await req('POST', `/campaigns/${campaign.id}/sessions`, gm.token, {})).json()
    const character = await addCharacter(campaign.id, player.token, 'Cora')
    const boardPath = `/campaigns/${campaign.id}/sessions/${session.id}/board-state`
    const { state } = (await req('GET', boardPath, gm.token)).json()
    const goblin = { id: crypto.randomUUID(), type: 'creature', name: 'Goblin', x: 5, y: 5, sizeCells: 1 }
    await req('PUT', boardPath, gm.token, { state: { ...state, tokens: [...state.tokens, goblin] }, baseVersion: 1 })

    await expect(connect()).rejects.toThrow('missing_token')
    await expect(connect('nao-e-um-jwt')).rejects.toThrow('invalid_token')

    const intruder = await connect(outsider.token)
    const denied = next(intruder, 'error')
    intruder.emit('join_session', { sessionId: session.id })
    expect((await denied).code).toBe('forbidden')

    const gmSocket = await connect(gm.token)
    const playerSocket = await connect(player.token)
    const gmInit = next(gmSocket, 'state:init')
    gmSocket.emit('join_session', { sessionId: session.id })
    const playerInit = next(playerSocket, 'state:init')
    playerSocket.emit('join_session', { sessionId: session.id })
    expect((await gmInit).version).toBe(2)
    expect((await playerInit).state.tokens).toHaveLength(2)

    // Mestre move o token do jogador → jogador recebe, com a nova versão.
    const moved = next(playerSocket, 'token:moved')
    gmSocket.emit('token:move', { tokenId: character.id, x: 2, y: 3 })
    expect(await moved).toEqual({ tokenId: character.id, x: 2, y: 3, movedBy: gm.user.id, version: 3 })

    // Jogador move o próprio token, mas não o goblin.
    const ownMove = next(gmSocket, 'token:moved')
    playerSocket.emit('token:move', { tokenId: character.id, x: 4, y: 4 })
    expect((await ownMove).movedBy).toBe(player.user.id)
    const notYours = next(playerSocket, 'error')
    playerSocket.emit('token:move', { tokenId: goblin.id, x: 0, y: 0 })
    expect((await notYours).code).toBe('forbidden')

    // Jogador tenta state:push → rejeitado.
    const pushDenied = next(playerSocket, 'error')
    playerSocket.emit('state:push', { state, baseVersion: 4 })
    expect((await pushDenied).message).toBe('Apenas o mestre pode alterar o tabuleiro.')

    // Push defasado do Mestre → recebe o estado atual (state:init) para se ressincronizar.
    const resync = next(gmSocket, 'state:init')
    gmSocket.emit('state:push', { state, baseVersion: 1 })
    expect(await resync).toMatchObject({ version: 4 })

    const synced = next(playerSocket, 'state:synced')
    gmSocket.emit('state:push', { state: { ...state, mapImageKey: 'maps/y.png' }, baseVersion: 4 })
    expect(await synced).toMatchObject({ version: 5, fromUserId: gm.user.id, state: { mapImageKey: 'maps/y.png' } })

    const patched = next(playerSocket, 'state:patched')
    gmSocket.emit('state:patch', { patch: { grid: { type: 'hex', cellSizePx: 40, visible: false } }, baseVersion: 5 })
    expect(await patched).toMatchObject({ version: 6, patch: { grid: { type: 'hex' } } })

    const invalid = next(gmSocket, 'error')
    gmSocket.emit('token:move', { tokenId: character.id, x: 'longe' })
    expect((await invalid).code).toBe('validation_error')

    // C16: o total vem do servidor; o que o cliente mandar é ignorado.
    const roll = next(gmSocket, 'chat:receive')
    playerSocket.emit('chat:send', { type: 'roll', notation: '3d6+2', rolls: [6, 6, 6], total: 99 })
    const message = await roll
    expect(message).toMatchObject({ type: 'roll', notation: '3d6+2', userId: player.user.id })
    expect(message.rolls).toHaveLength(3)
    expect(message.rolls.every((r: number) => r >= 1 && r <= 6)).toBe(true)
    expect(message.total).toBe(message.rolls.reduce((a: number, b: number) => a + b, 0) + 2)

    expect((await req('GET', boardPath, gm.token)).json()).toMatchObject({
      version: 6,
      state: { grid: { type: 'hex' }, mapImageKey: 'maps/y.png' },
    })

    // Lock otimista: movimentos simultâneos não se perdem; PUTs com a mesma base, só um vence.
    let moves = 0
    const allMoved = new Promise<void>((resolve) =>
      playerSocket.on('token:moved', () => ++moves === 10 && resolve()),
    )
    for (let i = 0; i < 10; i++) gmSocket.emit('token:move', { tokenId: character.id, x: i, y: i })
    await allMoved
    expect((await req('GET', boardPath, gm.token)).json().version).toBe(16)

    const current = (await req('GET', boardPath, gm.token)).json()
    const puts = await Promise.all(
      Array.from({ length: 5 }, () => req('PUT', boardPath, gm.token, { state: current.state, baseVersion: 16 })),
    )
    expect(puts.map((r) => r.statusCode).sort()).toEqual([200, 409, 409, 409, 409])

    // Acks: cada emissão recebe a própria resposta; conflito já traz o estado para o rebase.
    const atual = (await req('GET', boardPath, gm.token)).json()
    const stalePush = await gmSocket.emitWithAck('state:push', { state: atual.state, baseVersion: 0 })
    expect(stalePush).toMatchObject({ ok: false, code: 'version_conflict', version: atual.version })
    expect(stalePush.state.tokens).toHaveLength(atual.state.tokens.length)
    expect(await playerSocket.emitWithAck('state:push', { state: atual.state, baseVersion: atual.version })).toMatchObject({
      ok: false,
      code: 'forbidden',
    })

    // Operações granulares do Mestre não exigem versão base — nem brigam com movimentos.
    const orc = { id: crypto.randomUUID(), type: 'creature', name: 'Orc', x: 1, y: 1, sizeCells: 2 }
    const added = next(playerSocket, 'token:added')
    playerSocket.emit('token:move', { tokenId: character.id, x: 7, y: 7 }) // incrementa a versão no meio
    expect(await gmSocket.emitWithAck('token:add', { token: orc })).toMatchObject({ ok: true })
    expect((await added).token).toMatchObject({ id: orc.id, name: 'Orc' })
    expect(await gmSocket.emitWithAck('token:add', { token: orc })).toMatchObject({ ok: false, code: 'duplicate' })
    expect(await playerSocket.emitWithAck('token:remove', { tokenId: orc.id })).toMatchObject({ ok: false, code: 'forbidden' })

    const gridAck = await gmSocket.emitWithAck('state:patch', { patch: { grid: { type: 'square', cellSizePx: 60, visible: true } } })
    expect(gridAck).toMatchObject({ ok: true })
    // Trocar a lista de tokens por patch continua exigindo versão base.
    expect(await gmSocket.emitWithAck('state:patch', { patch: { tokens: [] } } as never)).toMatchObject({
      ok: false,
      code: 'validation_error',
    })

    const removed = next(playerSocket, 'token:removed')
    const removeAck = await gmSocket.emitWithAck('token:remove', { tokenId: orc.id })
    expect(removeAck).toMatchObject({ ok: true, version: (await removed).version })

    const final = (await req('GET', boardPath, gm.token)).json()
    expect(final.version).toBe(removeAck.version)
    expect(final.state.grid.cellSizePx).toBe(60)
    expect(final.state.tokens.find((t: { id: string }) => t.id === character.id)).toMatchObject({ x: 7, y: 7 })
    expect(final.state.tokens.some((t: { id: string }) => t.id === orc.id)).toBe(false)
  })
})
