// Testes de API da fase 2 (RF-A, RF-S01, RF-U). Exigem Postgres no DATABASE_URL:
//   docker compose up -d && pnpm --filter @scrollforge/api migrate && pnpm --filter @scrollforge/api seed
import argon2 from 'argon2'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { buildApp } from '../app.js'
import { prisma } from '../lib/prisma.js'

process.env.RATE_LIMIT = 'off' // RN-17 é coberto em ratelimit.test.ts

const dbUp = await prisma
  .$queryRaw`SELECT 1`.then(
    () => true,
    () => false,
  )
if (!dbUp) console.warn('[identity.test] banco indisponível — testes pulados')

describe.skipIf(!dbUp)('identidade', () => {
  let app: FastifyInstance
  const tag = Math.random().toString(36).slice(2, 8)
  const emailOf = (n: string) => `${n}-${tag}@example.com`

  const post = (url: string, body: unknown, token?: string) =>
    app.inject({
      method: 'POST',
      url: `/api/v1${url}`,
      payload: body as object,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    })

  const get = (url: string, token?: string) =>
    app.inject({ url: `/api/v1${url}`, headers: token ? { authorization: `Bearer ${token}` } : {} })

  beforeAll(async () => {
    app = await buildApp()
  })

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: `-${tag}@example.com` } } })
    await app.close()
    await prisma.$disconnect()
  })

  /** Usuário semeado direto no banco (o primeiro de todos não teria convite). */
  async function seedUser(name: string) {
    const user = await prisma.user.create({
      data: {
        username: `${name}-${tag}`,
        email: emailOf(name),
        passwordHash: await argon2.hash('senha12345'),
      },
    })
    return { user, token: app.jwt.sign({ sub: user.id }) }
  }

  test('RF-A02: convite tem formato INV-XXXXXX, vale 1 h e aparece na listagem', async () => {
    const { token } = await seedUser('host')
    const res = await post('/invite-codes', undefined, token)
    expect(res.statusCode).toBe(201)
    const invite = res.json()
    expect(invite.code).toMatch(/^INV-[A-Z0-9]{6}$/)
    expect(invite.status).toBe('active')
    const ttl = new Date(invite.expiresAt).getTime() - new Date(invite.createdAt).getTime()
    expect(ttl).toBeGreaterThan(59 * 60 * 1000)
    expect(ttl).toBeLessThanOrEqual(60 * 60 * 1000)

    const list = await get('/invite-codes', token)
    expect(list.json().map((c: { code: string }) => c.code)).toContain(invite.code)
  })

  test('RF-A01/RN-11/RF-A03: registro com convite, unicidade e login', async () => {
    const { user: host, token } = await seedUser('inviter')
    const invite = (await post('/invite-codes', undefined, token)).json()

    const semConvite = await post('/users', {
      username: `x-${tag}`,
      email: emailOf('x'),
      password: 'senha12345',
    })
    expect(semConvite.statusCode).toBe(422)
    expect(semConvite.json().details.inviteCode).toBeDefined()

    const invalido = await post('/users', {
      username: `y-${tag}`,
      email: emailOf('y'),
      password: 'senha12345',
      inviteCode: 'INV-ZZZZZZ',
    })
    expect(invalido.json().code).toBe('invalid_invite_code')

    const curta = await post('/users', {
      username: `z-${tag}`,
      email: emailOf('z'),
      password: 'curta',
      inviteCode: invite.code,
    })
    expect(curta.statusCode).toBe(422)

    // C17: email normalizado no registro e no login.
    const ok = await post('/users', {
      username: `novo-${tag}`,
      email: `  ${emailOf('novo').toUpperCase()}  `,
      password: 'senha12345',
      inviteCode: invite.code,
    })
    expect(ok.statusCode).toBe(201)
    expect(ok.json().user.email).toBe(emailOf('novo'))
    expect(ok.json().token).toBeTruthy()

    const criado = await prisma.user.findUniqueOrThrow({ where: { email: emailOf('novo') } })
    expect(criado.invitedById).toBe(host.id)
    expect((await prisma.inviteCode.findUniqueOrThrow({ where: { code: invite.code } })).usesCount).toBe(1)

    const dup = await post('/users', {
      username: `outro-${tag}`,
      email: emailOf('novo'),
      password: 'senha12345',
      inviteCode: invite.code,
    })
    expect(dup.statusCode).toBe(422)
    expect(dup.json().error).toBe('Email já está em uso')

    const login = await post('/auth/login', { email: emailOf('novo').toUpperCase(), password: 'senha12345' })
    expect(login.statusCode).toBe(200)
    expect(login.json().user.id).toBe(criado.id)

    const errado = await post('/auth/login', { email: emailOf('novo'), password: 'errada12345' })
    expect(errado.statusCode).toBe(401)
    expect(errado.json().error).toBe('Email ou senha inválidos')
  })

  test('RN-11: convite expirado é recusado', async () => {
    const { token } = await seedUser('expirado')
    const invite = (await post('/invite-codes', undefined, token)).json()
    await prisma.inviteCode.update({
      where: { code: invite.code },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })

    const res = await post('/users', {
      username: `w-${tag}`,
      email: emailOf('w'),
      password: 'senha12345',
      inviteCode: invite.code,
    })
    expect(res.statusCode).toBe(422)
    expect(res.json().code).toBe('expired_invite_code')

    const list = await get('/invite-codes', token)
    expect(list.json()[0].status).toBe('expired')
  })

  test('RF-A05/RN-10: alterar email ou senha exige senha atual', async () => {
    const { user, token } = await seedUser('perfil')
    const patch = (body: unknown) =>
      app.inject({
        method: 'PATCH',
        url: '/api/v1/users/me',
        payload: body as object,
        headers: { authorization: `Bearer ${token}` },
      })

    expect((await get('/users/me', token)).json()).toMatchObject({ id: user.id, email: emailOf('perfil') })

    expect((await patch({ username: `perfil2-${tag}` })).statusCode).toBe(200)

    const semSenha = await patch({ email: emailOf('perfil-novo') })
    expect(semSenha.statusCode).toBe(401)
    expect(semSenha.json().error).toBe('Senha atual incorreta.')

    const comSenha = await patch({ email: emailOf('perfil-novo'), currentPassword: 'senha12345' })
    expect(comSenha.statusCode).toBe(200)
    expect(comSenha.json().email).toBe(emailOf('perfil-novo'))

    expect((await patch({ password: 'novasenha123', currentPassword: 'senha12345' })).statusCode).toBe(200)
    const relogin = await post('/auth/login', { email: emailOf('perfil-novo'), password: 'novasenha123' })
    expect(relogin.statusCode).toBe(200)
  })

  test('RF-A06: excluir a conta cascateia', async () => {
    const { user, token } = await seedUser('adeus')
    await post('/invite-codes', undefined, token)

    const res = await app.inject({
      method: 'DELETE',
      url: '/api/v1/users/me',
      headers: { authorization: `Bearer ${token}` },
    })
    expect(res.statusCode).toBe(204)
    expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull()
    expect(await prisma.inviteCode.count({ where: { creatorId: user.id } })).toBe(0)
  })

  test('RF-A07/RF-S01: rotas privadas exigem token; sistemas são públicos', async () => {
    expect((await get('/users/me')).statusCode).toBe(401)
    expect((await app.inject({ method: 'POST', url: '/api/v1/invite-codes' })).statusCode).toBe(401)

    const sistemas = await get('/rpg-systems')
    expect(sistemas.statusCode).toBe(200)
    const [primeiro] = sistemas.json()
    if (primeiro) {
      expect(primeiro).toHaveProperty('slug')
      expect(Array.isArray(primeiro.attributeDefinitions)).toBe(true)
      expect(Array.isArray(primeiro.creatureSchema)).toBe(true)
    }
  })

  test('RF-U01/U02/U04: presign valida tipo, subpasta e reaproveita chave', async () => {
    const { token } = await seedUser('upload')
    expect((await post('/uploads/presign', { filename: 'a.png', contentType: 'image/png' })).statusCode).toBe(401)

    const tipoRuim = await post('/uploads/presign', { filename: 'a.pdf', contentType: 'application/pdf' }, token)
    expect(tipoRuim.statusCode).toBe(422)

    const pastaRuim = await post(
      '/uploads/presign',
      { filename: 'a.png', contentType: 'image/png', subfolder: 'segredos' },
      token,
    )
    expect(pastaRuim.statusCode).toBe(422)

    const res = await post(
      '/uploads/presign',
      { filename: 'retrato.PNG', contentType: 'image/png', subfolder: 'avatars', existingKey: 'avatars/antigo.png' },
      token,
    )
    // Sem R2/MinIO configurado a rota responde 503; com storage, devolve a chave reaproveitada.
    if (res.statusCode === 200) expect(res.json().key).toBe('avatars/antigo.png')
    else expect(res.json().code).toBe('storage_unavailable')
  })
})
