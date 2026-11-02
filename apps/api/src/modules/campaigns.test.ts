// Testes de API da fase 3 (RF-F, RF-C, RF-P; RN-01..05). Exigem Postgres com seed:
//   docker compose up -d && pnpm migrate && pnpm seed
import argon2 from 'argon2'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { buildApp } from '../app.js'
import { prisma } from '../lib/prisma.js'

process.env.RATE_LIMIT = 'off'

const dbUp = await prisma
  .$queryRaw`SELECT 1`.then(
    () => true,
    () => false,
  )
if (!dbUp) console.warn('[campaigns.test] banco indisponível — testes pulados')

describe.skipIf(!dbUp)('fichas, campanhas e personagens', () => {
  let app: FastifyInstance
  let systemId: string
  const tag = Math.random().toString(36).slice(2, 8)

  const req = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, token?: string, body?: unknown) =>
    app.inject({
      method,
      url: `/api/v1${url}`,
      payload: body as object,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    })

  /** Ficha válida para o sistema semeado (todos os `required` preenchidos). */
  const validAttributes = (name: string) => ({
    name,
    race: 'Humano',
    class_name: 'Mago',
    level: 3,
    strength: 10,
    dexterity: 12,
    constitution: 14,
    intelligence: 16,
    wisdom: 11,
    charisma: 9,
    max_hit_points: 24,
    armor_class: 13,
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

  async function createTemplate(token: string, name: string) {
    const res = await req('POST', '/character-templates', token, {
      name,
      systemId,
      attributeValues: validAttributes(name),
    })
    expect(res.statusCode).toBe(201)
    return res.json()
  }

  async function createCampaign(token: string, extra: Record<string, unknown> = {}) {
    const res = await req('POST', '/campaigns', token, { name: `Campanha ${tag}`, systemId, ...extra })
    expect(res.statusCode).toBe(201)
    return res.json()
  }

  beforeAll(async () => {
    app = await buildApp()
    systemId = (await prisma.rpgSystem.findFirstOrThrow({ where: { slug: 'dnd-5e' } })).id
  })

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: `-${tag}@example.com` } } })
    await app.close()
    await prisma.$disconnect()
  })

  test('RF-F01/F03: ficha valida atributos contra as definições do sistema', async () => {
    const { token } = await seedUser('fichas')

    const semNome = await req('POST', '/character-templates', token, {
      name: 'Sem atributos',
      systemId,
      attributeValues: {},
    })
    expect(semNome.statusCode).toBe(422)
    expect(semNome.json().details.name).toContain('Nome é obrigatório')
    expect(semNome.json().details.max_hit_points).toBeDefined()

    const foraDaFaixa = await req('POST', '/character-templates', token, {
      name: 'Forte demais',
      systemId,
      attributeValues: { ...validAttributes('Forte demais'), strength: 30 },
    })
    expect(foraDaFaixa.json().details.strength).toContain('Força deve ser no máximo 20')

    const opcaoInvalida = await req('POST', '/character-templates', token, {
      name: 'Raça estranha',
      systemId,
      attributeValues: { ...validAttributes('Raça estranha'), race: 'Kobold' },
    })
    expect(opcaoInvalida.json().details.race).toBeDefined()

    // `combobox` aceita valor livre fora das opções (RF-F02).
    const livre = await req('POST', '/character-templates', token, {
      name: 'Classe caseira',
      systemId,
      attributeValues: { ...validAttributes('Classe caseira'), class_name: 'Artífice' },
    })
    expect(livre.statusCode).toBe(201)

    const lista = await req('GET', '/character-templates', token)
    expect(lista.json()).toHaveLength(1)
  })

  test('C8: ficha de terceiro não é acessível', async () => {
    const dono = await seedUser('dono-ficha')
    const outro = await seedUser('outro-ficha')
    const ficha = await createTemplate(dono.token, 'Privada')

    expect((await req('GET', `/character-templates/${ficha.id}`, outro.token)).statusCode).toBe(404)
    expect((await req('PATCH', `/character-templates/${ficha.id}`, outro.token, { name: 'X' })).statusCode).toBe(404)
    expect((await req('GET', `/character-templates/${ficha.id}`, dono.token)).statusCode).toBe(200)

    const renomeada = await req('PATCH', `/character-templates/${ficha.id}`, dono.token, { name: 'Renomeada' })
    expect(renomeada.json().name).toBe('Renomeada')
    expect((await req('DELETE', `/character-templates/${ficha.id}`, dono.token)).statusCode).toBe(204)
  })

  test('RF-C01/C03/C07: criar, listar e arquivar campanha', async () => {
    const { user, token } = await seedUser('gm')
    const campanha = await createCampaign(token, { description: 'teste', tags: ['sombrio'], maxPlayers: 2 })

    expect(campanha.inviteCode).toMatch(/^[A-Z0-9]{8}$/)
    expect(campanha.isOwner).toBe(true)
    expect(campanha.memberCount).toBe(0) // o dono entra como `gm`, não conta como vaga
    expect(campanha.members).toHaveLength(1)
    expect(campanha.members[0]).toMatchObject({ id: user.id, role: 'gm' })

    const lista = await req('GET', '/campaigns', token)
    expect(lista.json().map((c: { id: string }) => c.id)).toContain(campanha.id)
    expect(lista.json()[0]).toMatchObject({ nextSession: null, players: [] })

    // A lista traz a próxima sessão: a agendada com data vem antes da sem data.
    await prisma.session.createMany({
      data: [
        { campaignId: campanha.id, sessionNumber: 1, title: 'Sem data' },
        { campaignId: campanha.id, sessionNumber: 2, title: 'Sábado', scheduledAt: new Date(Date.now() + 864e5) },
      ],
    })
    expect((await req('GET', '/campaigns', token)).json()[0].nextSession).toMatchObject({ sessionNumber: 2, title: 'Sábado' })

    // RN-04: arquivada só aparece com includeArchived=true.
    await req('PATCH', `/campaigns/${campanha.id}`, token, { status: 'archived' })
    expect((await req('GET', '/campaigns', token)).json()).toHaveLength(0)
    expect((await req('GET', '/campaigns?includeArchived=true', token)).json()).toHaveLength(1)

    // RF-C07: reativar.
    expect((await req('PATCH', `/campaigns/${campanha.id}`, token, { status: 'active' })).json().status).toBe('active')
  })

  test('RF-C04/RN-04/C7: entrar por convite, lotação e visibilidade do código', async () => {
    const gm = await seedUser('gm-join')
    const jogador = await seedUser('jogador-join')
    const extra = await seedUser('extra-join')
    const campanha = await createCampaign(gm.token, { maxPlayers: 1 })

    expect((await req('POST', '/campaigns/join', jogador.token, { inviteCode: 'NAOEXIST' })).statusCode).toBe(404)

    const entrou = await req('POST', '/campaigns/join', jogador.token, { inviteCode: campanha.inviteCode })
    expect(entrou.statusCode).toBe(200)
    expect(entrou.json().memberCount).toBe(1)
    expect(entrou.json().inviteCode).toBeNull() // C7
    expect(entrou.json().isOwner).toBe(false)

    const denovo = await req('POST', '/campaigns/join', jogador.token, { inviteCode: campanha.inviteCode })
    expect(denovo.json().error).toBe('Você já faz parte desta campanha.')

    const cheia = await req('POST', '/campaigns/join', extra.token, { inviteCode: campanha.inviteCode })
    expect(cheia.json().error).toBe('Esta campanha está cheia.')

    await req('PATCH', `/campaigns/${campanha.id}`, gm.token, { status: 'archived', maxPlayers: 10 })
    const arquivada = await req('POST', '/campaigns/join', extra.token, { inviteCode: campanha.inviteCode })
    expect(arquivada.json().error).toBe('Esta campanha está arquivada.')
  })

  test('RN-01: não-participante é barrado; jogador não faz ação estrutural', async () => {
    const gm = await seedUser('gm-rn01')
    const jogador = await seedUser('jogador-rn01')
    const estranho = await seedUser('estranho-rn01')
    const campanha = await createCampaign(gm.token)
    await req('POST', '/campaigns/join', jogador.token, { inviteCode: campanha.inviteCode })

    const fora = await req('GET', `/campaigns/${campanha.id}`, estranho.token)
    expect(fora.statusCode).toBe(403)
    expect(fora.json().error).toBe('Você não pertence a esta campanha.')

    expect((await req('GET', `/campaigns/${campanha.id}`, jogador.token)).statusCode).toBe(200)

    const edicao = await req('PATCH', `/campaigns/${campanha.id}`, jogador.token, { name: 'Roubada' })
    expect(edicao.statusCode).toBe(403)
    expect(edicao.json().error).toBe('Apenas o mestre pode realizar esta ação.')
    expect((await req('DELETE', `/campaigns/${campanha.id}`, jogador.token)).statusCode).toBe(403)
  })

  test('RF-C05: jogador sai, dono não', async () => {
    const gm = await seedUser('gm-leave')
    const jogador = await seedUser('jogador-leave')
    const campanha = await createCampaign(gm.token)
    await req('POST', '/campaigns/join', jogador.token, { inviteCode: campanha.inviteCode })

    const dono = await req('DELETE', `/campaigns/${campanha.id}/leave`, gm.token)
    expect(dono.statusCode).toBe(422)
    expect(dono.json().error).toBe('O dono não pode sair da própria campanha.')

    expect((await req('DELETE', `/campaigns/${campanha.id}/leave`, jogador.token)).statusCode).toBe(204)
    expect((await req('GET', `/campaigns/${campanha.id}`, jogador.token)).statusCode).toBe(403)
  })

  test('RF-P01/P05/RN-05: uma ficha por jogador, e ela precisa ser dele', async () => {
    const gm = await seedUser('gm-pers')
    const jogador = await seedUser('jogador-pers')
    const campanha = await createCampaign(gm.token)
    await req('POST', '/campaigns/join', jogador.token, { inviteCode: campanha.inviteCode })

    const minha = await createTemplate(jogador.token, 'Elara')
    const doGm = await createTemplate(gm.token, 'Vilão')

    const alheia = await req('POST', `/campaigns/${campanha.id}/characters`, jogador.token, { templateId: doGm.id })
    expect(alheia.statusCode).toBe(422)
    expect(alheia.json().error).toBe('Esta ficha não pertence ao jogador.')

    const criado = await req('POST', `/campaigns/${campanha.id}/characters`, jogador.token, {
      templateId: minha.id,
      currentHp: 20,
    })
    expect(criado.statusCode).toBe(201)
    // RF-P05: max_hp e nome de exibição vêm dos atributos da ficha.
    expect(criado.json().maxHp).toBe(24)
    expect(criado.json().characterDisplayName).toBe('Elara')
    expect(criado.json().isMine).toBe(true)

    const outra = await createTemplate(jogador.token, 'Segunda')
    const duplicada = await req('POST', `/campaigns/${campanha.id}/characters`, jogador.token, {
      templateId: outra.id,
    })
    expect(duplicada.json().error).toBe('Você já tem uma ficha nesta campanha.')

    // RF-P04: PV fora da faixa é recusado; o Mestre também edita.
    const id = criado.json().id
    expect((await req('PATCH', `/campaigns/${campanha.id}/characters/${id}`, jogador.token, { currentHp: 99 })).statusCode).toBe(422)
    expect((await req('PATCH', `/campaigns/${campanha.id}/characters/${id}`, gm.token, { currentHp: 5 })).json().currentHp).toBe(5)

    const estranho = await seedUser('estranho-pers')
    expect((await req('GET', `/campaigns/${campanha.id}/characters`, estranho.token)).statusCode).toBe(403)
  })

  test('RN-02: campanha finalizada é somente leitura', async () => {
    const gm = await seedUser('gm-ro')
    const campanha = await createCampaign(gm.token)
    const ficha = await createTemplate(gm.token, 'Mestre-PJ')
    await req('PATCH', `/campaigns/${campanha.id}`, gm.token, { status: 'finished' })

    const res = await req('POST', `/campaigns/${campanha.id}/characters`, gm.token, { templateId: ficha.id })
    expect(res.statusCode).toBe(422)
    expect(res.json().error).toBe('Esta campanha está em modo somente leitura.')
  })

  test('RF-C06/C14: excluir campanha leva membros e personagens', async () => {
    const gm = await seedUser('gm-del')
    const campanha = await createCampaign(gm.token)
    const ficha = await createTemplate(gm.token, 'Descartável')
    const personagem = await req('POST', `/campaigns/${campanha.id}/characters`, gm.token, { templateId: ficha.id })
    expect(personagem.statusCode).toBe(201)

    expect((await req('DELETE', `/campaigns/${campanha.id}`, gm.token)).statusCode).toBe(204)
    expect(await prisma.campaignCharacter.count({ where: { campaignId: campanha.id } })).toBe(0)
    expect(await prisma.campaignMember.count({ where: { campaignId: campanha.id } })).toBe(0)
    // A ficha do usuário sobrevive à campanha.
    expect(await prisma.characterTemplate.findUnique({ where: { id: ficha.id } })).not.toBeNull()
  })
})
