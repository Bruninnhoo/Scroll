import type { CampaignCharacter, CharacterTemplate } from '@prisma/client'
import {
  BoardState,
  CharacterToken,
  EMPTY_BOARD_STATE,
  type ClientToServer,
  type ServerToClient,
  type Token,
} from '@scrollforge/shared'
import { randomInt } from 'node:crypto'
import type { Namespace } from 'socket.io'
import { AppError } from '../../lib/errors.js'
import { json, prisma } from '../../lib/prisma.js'

export type SocketData = {
  userId: string
  username: string
  sessionId?: string
  campaignId?: string
  isGM?: boolean
  readOnly?: boolean
}
export type BoardNamespace = Namespace<ClientToServer, ServerToClient, Record<string, never>, SocketData>

export const room = (sessionId: string) => `session:${sessionId}`

export type Snapshot = { state: BoardState; version: number }

/** C10: sessão sem estado salvo responde estado vazio, `version: 0`. */
export async function loadBoard(sessionId: string) {
  const row = await prisma.boardState.findUnique({ where: { sessionId } })
  return {
    state: BoardState.safeParse(row?.state).data ?? EMPTY_BOARD_STATE,
    version: row?.version ?? 0,
    updatedAt: row?.updatedAt ?? null,
  }
}

/** C11: a versão enviada pelo cliente tem de ser a atual. Usar dentro do `fn` de `mutateBoard`. */
export function assertBaseVersion(current: Snapshot, baseVersion: number) {
  if (current.version !== baseVersion) {
    throw new AppError(409, 'O tabuleiro foi alterado por outra pessoa. Recarregue o estado.', 'version_conflict')
  }
}

/**
 * Único caminho de escrita do tabuleiro (REST e socket). `fn` recebe o estado atual e devolve o
 * novo, ou `null` para não gravar; se lançar, nada é gravado. A linha fica travada (`FOR UPDATE`)
 * até o fim da transação, então escritores da mesma sessão entram em fila no próprio Postgres e
 * cada escrita aceita incrementa `version` exatamente uma vez.
 */
export async function mutateBoard(
  sessionId: string,
  campaignId: string,
  fn: (current: Snapshot) => BoardState | null,
): Promise<Snapshot | null> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      INSERT INTO "BoardState" ("sessionId", "campaignId", "updatedAt")
      VALUES (${sessionId}, ${campaignId}, now()) ON CONFLICT DO NOTHING`
    const [row] = await tx.$queryRaw<{ state: unknown; version: number }[]>`
      SELECT state, version FROM "BoardState" WHERE "sessionId" = ${sessionId} FOR UPDATE`
    const current = { state: BoardState.safeParse(row!.state).data ?? EMPTY_BOARD_STATE, version: row!.version }

    const next = fn(current)
    if (!next) return null
    const version = current.version + 1
    await tx.boardState.update({ where: { sessionId }, data: { state: json(next), version } })
    return { state: next, version }
  })
}

type CharacterWithTemplate = CampaignCharacter & { template: CharacterTemplate }

/** Token de jogador no board: o id é o do personagem de campanha, o que torna a inserção idempotente. */
export function playerToken(character: CharacterWithTemplate): Token {
  const token = CharacterToken.parse(character.token ?? {})
  const attributes = (character.template.attributeValues ?? {}) as Record<string, unknown>
  return {
    id: character.id,
    type: 'player',
    name: typeof attributes.name === 'string' ? attributes.name : character.template.name,
    imageKey: token.thumbnailKey ?? token.imageKey ?? null,
    x: 0,
    y: 0,
    sizeCells: token.size ?? 1,
    ownerId: character.ownerId,
  }
}

/** RF-Se02/Se03/P03: garante um token por personagem e avisa quem está na sala. */
export async function ensurePlayerTokens(
  board: BoardNamespace,
  session: { id: string; campaignId: string },
  characters: CharacterWithTemplate[],
  byUserId: string,
) {
  const tokens = characters.map(playerToken)
  const snapshot = await mutateBoard(session.id, session.campaignId, ({ state }) => {
    const present = new Set(state.tokens.map((t) => t.id))
    const missing = tokens.filter((t) => !present.has(t.id))
    return missing.length ? { ...state, tokens: [...state.tokens, ...missing] } : null
  })
  if (snapshot) board.to(room(session.id)).emit('state:synced', { ...snapshot, fromUserId: byUserId })
}

/** C16: rolagem no servidor. A notação já foi validada por `DiceNotation`. */
export function rollDice(notation: string) {
  const [, count, sides, modifier] = /^(\d+)d(\d+)([+-]\d+)?$/.exec(notation)!
  const rolls = Array.from({ length: Number(count) }, () => randomInt(1, Number(sides) + 1))
  return { rolls, total: rolls.reduce((a, b) => a + b, 0) + Number(modifier ?? 0) }
}
