// Testes de API da fase 4 (RF-B, RF-M, RF-I; RN-08, RN-12..15). Exigem Postgres com seed:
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
if (!dbUp) console.warn('[libraries.test] banco indisponível — testes pulados')

describe.skipIf(!dbUp)('bibliotecas, marketplace, importações, inventário e diário', () => {
  let app: FastifyInstance
  let systemId: string
  const tag = Math.random().toString(36).slice(2, 8)
  const criadas: string[] = []

  const req = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, token?: string, body?: unknown) =>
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

  async function createLibrary(token: string, extra: Record<string, unknown> = {}) {
    const res = await req('POST', '/libraries', token, { name: `Biblioteca ${tag}`, ...extra })
    expect(res.statusCode).toBe(201)
    criadas.push(res.json().id)
    return res.json()
  }

  async function createItem(token: string, libraryId: string, body: Record<string, unknown>) {
    const res = await req('POST', `/libraries/${libraryId}/items`, token, body)
    expect(res.statusCode).toBe(201)
    return res.json()
  }

  /** Campanha com Mestre e um jogador já dentro, cada um com sua ficha. */
  async function createCampaignWithPlayer(gm: string, player: string) {
    const campanha = (await req('POST', '/campaigns', gm, { name: `Campanha ${tag}`, systemId })).json()
    await req('POST', '/campaigns/join', player, { inviteCode: campanha.inviteCode })
    return campanha
  }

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

  async function createCharacter(token: string, campaignId: string, name: string) {
    const ficha = await req('POST', '/character-templates', token, {
      name,
      systemId,
      attributeValues: validAttributes(name),
    })
    const personagem = await req('POST', `/campaigns/${campaignId}/characters`, token, {
      templateId: ficha.json().id,
    })
    expect(personagem.statusCode).toBe(201)
    return personagem.json()
  }

  beforeAll(async () => {
    app = await buildApp()
    systemId = (await prisma.rpgSystem.findFirstOrThrow({ where: { slug: 'dnd-5e' } })).id
  })

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: `-${tag}@example.com` } } })
    await prisma.library.deleteMany({ where: { id: { in: criadas } } })
    await app.close()
    await prisma.$disconnect()
  })

  test('RN-13: biblioteca privada de terceiro não existe para quem não é o criador', async () => {
    const dono = await seedUser('dono-lib')
    const outro = await seedUser('outro-lib')
    const privada = await createLibrary(dono.token, { visibility: 'private' })
    const publica = await createLibrary(dono.token, { name: `Pública ${tag}` })
    const item = await createItem(dono.token, privada.id, { name: 'Adaga secreta' })

    expect((await req('GET', `/libraries/${privada.id}`, outro.token)).statusCode).toBe(404)
    expect((await req('GET', `/libraries/${privada.id}/items`, outro.token)).statusCode).toBe(404)
    expect((await req('GET', `/libraries/${privada.id}/items/${item.id}`, outro.token)).statusCode).toBe(404)
    expect((await req('GET', `/libraries/${privada.id}`, dono.token)).statusCode).toBe(200)

    // RF-B06: a listagem mostra as próprias (qualquer visibilidade) e as públicas dos outros.
    const minhas = (await req('GET', '/libraries?perPage=100', dono.token)).json()
    expect(minhas.data.map((l: { id: string }) => l.id)).toEqual(expect.arrayContaining([privada.id, publica.id]))

    const deles = (await req('GET', '/libraries?perPage=100', outro.token)).json()
    const ids = deles.data.map((l: { id: string }) => l.id)
    expect(ids).toContain(publica.id)
    expect(ids).not.toContain(privada.id)

    // RN-13 por item: em biblioteca pública alheia, item privado não aparece em lugar nenhum.
    const aberto = await createItem(dono.token, publica.id, { name: 'Espada comum' })
    const oculto = await createItem(dono.token, publica.id, { name: 'Espada oculta', visibility: 'private' })
    const nomes = (body: { contents: { items: { name: string }[] } }) => body.contents.items.map((i) => i.name)
    expect(nomes((await req('GET', `/libraries/${publica.id}`, outro.token)).json())).toEqual(['Espada comum'])
    expect(nomes((await req('GET', `/libraries/${publica.id}`, dono.token)).json())).toHaveLength(2)
    expect((await req('GET', `/libraries/${publica.id}/items`, outro.token)).json().total).toBe(1)
    expect((await req('GET', `/libraries/${publica.id}/items/${oculto.id}`, outro.token)).statusCode).toBe(404)
    expect((await req('GET', `/libraries/${publica.id}/items/${aberto.id}`, outro.token)).statusCode).toBe(200)

    // Card do marketplace: contagem por tipo, com o mesmo recorte de visibilidade.
    const cardDeles = deles.data.find((l: { id: string }) => l.id === publica.id)
    expect(cardDeles.counts).toEqual({ creatures: 0, items: 0, spells: 0, maps: 0 }) // listado antes dos itens
    const depois = (await req('GET', '/libraries?perPage=100', outro.token)).json()
    expect(depois.data.find((l: { id: string }) => l.id === publica.id).counts.items).toBe(1)
    const meu = (await req('GET', '/libraries?perPage=100', dono.token)).json()
    expect(meu.data.find((l: { id: string }) => l.id === publica.id).counts.items).toBe(2)

    // Capa em mosaico: miniaturas do conteúdo, com o mesmo recorte (item privado não vaza).
    await prisma.libraryItem.updateMany({ where: { id: { in: [aberto.id, oculto.id] } }, data: { thumbnailKey: 'items/teste.png' } })
    const previewsDe = async (token: string) =>
      (await req('GET', '/libraries?perPage=100', token)).json().data.find((l: { id: string }) => l.id === publica.id).previews
    expect(await previewsDe(outro.token)).toHaveLength(1)
    expect(await previewsDe(dono.token)).toHaveLength(2)

    // RF-B08: só o criador escreve.
    expect((await req('PATCH', `/libraries/${publica.id}`, outro.token, { name: 'X' })).statusCode).toBe(403)
    expect((await req('POST', `/libraries/${publica.id}/items`, outro.token, { name: 'X' })).statusCode).toBe(403)
  })

  test('RF-B04: adaptação é validada contra o schema do sistema', async () => {
    const { token } = await seedUser('adapt')
    const library = await createLibrary(token)

    const invalida = await req('POST', `/libraries/${library.id}/items`, token, {
      name: 'Espada torta',
      systemAdaptations: [{ systemId, stats: { armor_class: 'muito', weight: 2.5 } }],
    })
    expect(invalida.statusCode).toBe(422)
    expect(invalida.json().details['stats.armor_class']).toBeDefined()

    const valida = await createItem(token, library.id, {
      name: 'Espada longa',
      category: 'weapon',
      systemAdaptations: [{ systemId, systemName: 'D&D 5e', stats: { damage: '1d8', weight: 3 } }],
    })
    expect(valida.systemAdaptations).toHaveLength(1)
    expect(valida.systemAdaptations[0].stats).toEqual({ damage: '1d8', weight: 3 })
  })

  test('RF-B07/RN-12: curtida e avaliação únicas, com estatísticas recalculadas', async () => {
    const dono = await seedUser('mkt-dono')
    const fa = await seedUser('mkt-fa')
    const library = await createLibrary(dono.token)

    expect((await req('POST', '/marketplace-likes', fa.token, { contentId: library.id })).statusCode).toBe(201)
    expect((await req('POST', '/marketplace-likes', fa.token, { contentId: library.id })).statusCode).toBe(422)

    const avaliacao = await req('POST', '/marketplace-reviews', fa.token, {
      contentId: library.id,
      rating: 4,
      comment: 'Boa',
    })
    expect(avaliacao.statusCode).toBe(201)
    expect((await req('POST', '/marketplace-reviews', fa.token, { contentId: library.id, rating: 2 })).statusCode).toBe(422)

    const comStats = (await req('GET', `/libraries/${library.id}`, fa.token)).json()
    expect(comStats.likesCount).toBe(1)
    expect(comStats.reviewsCount).toBe(1)
    expect(comStats.reviewsAvg).toBe(4)
    expect(comStats.liked).toBe(true)

    await req('PATCH', `/marketplace-reviews/${avaliacao.json().id}`, fa.token, { rating: 2 })
    expect((await req('GET', `/libraries/${library.id}`, dono.token)).json().reviewsAvg).toBe(2)

    // Descurtir usa o id do conteúdo, não o da curtida.
    expect((await req('DELETE', `/marketplace-likes/${library.id}?contentType=library`, fa.token)).statusCode).toBe(204)
    expect((await req('GET', `/libraries/${library.id}`, fa.token)).json().likesCount).toBe(0)

    // Só quem escreveu edita a avaliação.
    expect((await req('DELETE', `/marketplace-reviews/${avaliacao.json().id}`, dono.token)).statusCode).toBe(403)
  })

  test('RN-15/RF-M02: importar biblioteca cria cópias privadas e não duplica', async () => {
    const gm = await seedUser('imp-gm')
    const jogador = await seedUser('imp-player')
    const library = await createLibrary(gm.token)
    const espada = await createItem(gm.token, library.id, { name: 'Espada', starterItem: true })
    await createItem(gm.token, library.id, { name: 'Escudo' })

    const campanha = await createCampaignWithPlayer(gm.token, jogador.token)

    const primeira = await req('POST', `/campaigns/${campanha.id}/import-library`, gm.token, {
      libraryId: library.id,
      mode: 'full',
    })
    expect(primeira.statusCode).toBe(200)
    expect(primeira.json().importedCount).toBe(2)
    const privateLibraryId = primeira.json().privateLibraryId
    criadas.push(privateLibraryId)

    // RN-15: repetir não duplica nada.
    const segunda = await req('POST', `/campaigns/${campanha.id}/import-library`, gm.token, {
      libraryId: library.id,
      mode: 'full',
    })
    expect(segunda.json().importedCount).toBe(0)

    const importacoes = (await req('GET', `/campaigns/${campanha.id}/imports`, gm.token)).json()
    expect(importacoes).toHaveLength(2)
    expect(importacoes.every((i: { libraryTotalCount: number }) => i.libraryTotalCount === 2)).toBe(true)
    // RF-M06: item inicial na biblioteca entra inicial na campanha.
    expect(importacoes.find((i: { name: string }) => i.name === 'Espada').starter).toBe(true)

    // RF-M02: as cópias vivem na biblioteca privada, ligadas à origem.
    const copias = await prisma.libraryItem.findMany({ where: { libraryId: privateLibraryId } })
    expect(copias.map((c) => c.sourceId).sort()).toEqual([espada.id, importacoes[1].contentId].sort())

    // RF-M08: contadores da origem.
    expect((await prisma.library.findUniqueOrThrow({ where: { id: library.id } })).importsCount).toBe(2)
    expect((await prisma.libraryItem.findUniqueOrThrow({ where: { id: espada.id } })).importsCount).toBe(1)

    // C9: jogador não importa nem remove.
    expect(
      (await req('POST', `/campaigns/${campanha.id}/import`, jogador.token, {
        contentType: 'item',
        contentId: espada.id,
      })).statusCode,
    ).toBe(403)

    // RF-M05: remover por biblioteca leva as cópias junto.
    const removidas = await req('DELETE', `/campaigns/${campanha.id}/imports/by-library/${library.id}`, gm.token)
    expect(removidas.json().removedCount).toBe(2)
    expect(await prisma.libraryItem.count({ where: { libraryId: privateLibraryId } })).toBe(0)
  })

  test('RF-M04/C12: item único importado com nome e overrides na cópia', async () => {
    const gm = await seedUser('unico-gm')
    const library = await createLibrary(gm.token)
    const poção = await createItem(gm.token, library.id, { name: 'Poção', description: 'Cura 2d4' })
    const campanha = (await req('POST', '/campaigns', gm.token, { name: `Única ${tag}`, systemId })).json()

    const importada = await req('POST', `/campaigns/${campanha.id}/import`, gm.token, {
      contentType: 'item',
      contentId: poção.id,
      customName: 'Poção do Mestre',
      overrides: { description: 'Cura 4d4' },
    })
    expect(importada.statusCode).toBe(201)
    expect(importada.json().name).toBe('Poção do Mestre')
    criadas.push((await prisma.campaign.findUniqueOrThrow({ where: { id: campanha.id } })).privateLibraryId!)

    const copia = await prisma.libraryItem.findFirstOrThrow({ where: { sourceId: poção.id } })
    expect(copia.name).toBe('Poção do Mestre')
    expect(copia.description).toBe('Cura 4d4')
    expect((await prisma.libraryItem.findUniqueOrThrow({ where: { id: poção.id } })).description).toBe('Cura 2d4')

    // RN-15 de novo, agora pela rota de item único.
    const repetida = await req('POST', `/campaigns/${campanha.id}/import`, gm.token, {
      contentType: 'item',
      contentId: poção.id,
    })
    expect(repetida.statusCode).toBe(422)

    // RN-14: conteúdo não público não é importável.
    const privada = await createLibrary(gm.token, { name: `Privada ${tag}`, visibility: 'private' })
    const secreto = await createItem(gm.token, privada.id, { name: 'Segredo', visibility: 'private' })
    expect(
      (await req('POST', `/campaigns/${campanha.id}/import`, gm.token, {
        contentType: 'item',
        contentId: secreto.id,
      })).statusCode,
    ).toBe(404)
  })

  test('RN-08/RF-I03: jogador só adiciona item inicial; quantidade soma', async () => {
    const gm = await seedUser('inv-gm')
    const jogador = await seedUser('inv-player')
    const library = await createLibrary(gm.token)
    const racao = await createItem(gm.token, library.id, { name: 'Ração', starterItem: true })
    const artefato = await createItem(gm.token, library.id, { name: 'Artefato' })

    const campanha = await createCampaignWithPlayer(gm.token, jogador.token)
    await req('POST', `/campaigns/${campanha.id}/import-library`, gm.token, {
      libraryId: library.id,
      mode: 'full',
    })
    criadas.push((await prisma.campaign.findUniqueOrThrow({ where: { id: campanha.id } })).privateLibraryId!)

    const importacoes = (await req('GET', `/campaigns/${campanha.id}/imports`, gm.token)).json()
    const inicial = importacoes.find((i: { name: string }) => i.name === 'Ração')
    const naoInicial = importacoes.find((i: { name: string }) => i.name === 'Artefato')

    // RF-P02: o personagem já nasce com os itens iniciais da campanha.
    const personagem = await createCharacter(jogador.token, campanha.id, `Herói ${tag}`)
    const base = `/campaigns/${campanha.id}/characters/${personagem.id}/inventory`
    const inicialNoInventario = (await req('GET', base, jogador.token)).json()
    expect(inicialNoInventario).toHaveLength(1)
    expect(inicialNoInventario[0].name).toBe('Ração')

    // RN-08: jogador não adiciona item não inicial; o Mestre adiciona.
    expect((await req('POST', base, jogador.token, { importId: naoInicial.id })).statusCode).toBe(403)
    const peloGm = await req('POST', base, gm.token, { importId: naoInicial.id, quantity: 2 })
    expect(peloGm.statusCode).toBe(200)
    expect(peloGm.json()).toHaveLength(2)

    // RF-I03: adicionar de novo soma.
    const somado = await req('POST', base, jogador.token, { importId: inicial.id, quantity: 3 })
    expect(somado.json().find((e: { name: string }) => e.name === 'Ração').quantity).toBe(4)

    const entrada = somado.json().find((e: { name: string }) => e.name === 'Ração')
    const equipada = await req('PATCH', `${base}/${entrada.id}`, jogador.token, { equipped: true })
    expect(equipada.json().equipped).toBe(true)
    expect((await req('DELETE', `${base}/${entrada.id}`, jogador.token)).statusCode).toBe(204)

    // RN-08: o inventário de um jogador não é acessível a outro jogador.
    const estranho = await seedUser('inv-estranho')
    await req('POST', '/campaigns/join', estranho.token, { inviteCode: campanha.inviteCode })
    expect((await req('GET', base, estranho.token)).statusCode).toBe(403)
  })

  test('RN-09: dono escreve o diário, Mestre só lê', async () => {
    const gm = await seedUser('diario-gm')
    const jogador = await seedUser('diario-player')
    const campanha = await createCampaignWithPlayer(gm.token, jogador.token)
    const personagem = await createCharacter(jogador.token, campanha.id, `Escriba ${tag}`)
    const base = `/campaigns/${campanha.id}/characters/${personagem.id}/journal`

    const nota = await req('POST', base, jogador.token, { title: 'Sessão 1', content: 'Chegamos à taverna.' })
    expect(nota.statusCode).toBe(201)
    expect((await req('POST', base, gm.token, { title: 'Do mestre', content: 'x' })).statusCode).toBe(403)
    expect((await req('GET', base, gm.token)).statusCode).toBe(200)

    expect((await req('POST', base, jogador.token, { title: '  ', content: 'x' })).statusCode).toBe(422)

    // RF-I04: fixadas primeiro.
    await req('POST', base, jogador.token, { title: 'Sessão 2', content: 'Saímos.' })
    await req('PATCH', `${base}/${nota.json().id}`, jogador.token, { pinned: true })
    const lista = (await req('GET', base, jogador.token)).json()
    expect(lista[0].title).toBe('Sessão 1')
    expect((await req('DELETE', `${base}/${nota.json().id}`, jogador.token)).statusCode).toBe(204)
  })
})
