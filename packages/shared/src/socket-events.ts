import { z } from 'zod'
import { BoardState, DiceNotation, Token } from './schemas.js'

// Namespace /board (C11): o servidor é dono da versão; toda escrita aceita a incrementa em 1.
export const JoinSession = z.object({ sessionId: z.string().uuid() })
export const TokenMove = z.object({ tokenId: z.string().uuid(), x: z.number(), y: z.number() })
// Operações granulares do Mestre: não exigem versão base, então não colidem com movimentos.
export const TokenAdd = z.object({ token: Token })
export const TokenRemove = z.object({ tokenId: z.string().uuid() })
// `baseVersion` só é obrigatória quando o patch troca a lista de tokens inteira.
export const StatePatch = z
  .object({ patch: BoardState.partial(), baseVersion: z.number().int().min(0).optional() })
  .refine((v) => !v.patch.tokens || v.baseVersion !== undefined, {
    message: 'baseVersion é obrigatória ao substituir os tokens',
    path: ['baseVersion'],
  })
export const StatePush = z.object({ state: BoardState, baseVersion: z.number().int().min(0) })
export const ChatSend = z.union([
  z.object({ type: z.literal('message'), text: z.string().min(1).max(2000) }),
  z.object({ type: z.literal('roll'), notation: DiceNotation }),
])

/**
 * Resposta (ack do socket.io) de cada emissão — diz ao emissor se AQUELA emissão foi aceita.
 * Em `version_conflict` traz o estado atual para o cliente reaplicar a alteração (rebase).
 */
export type BoardAck =
  | { ok: true; version?: number }
  | { ok: false; error: string; code?: string; state?: BoardState; version?: number }
type Ack = (res: BoardAck) => void

export interface ClientToServer {
  join_session: (p: z.infer<typeof JoinSession>, ack?: Ack) => void
  'token:move': (p: z.infer<typeof TokenMove>, ack?: Ack) => void
  'token:add': (p: z.infer<typeof TokenAdd>, ack?: Ack) => void
  'token:remove': (p: z.infer<typeof TokenRemove>, ack?: Ack) => void
  'state:patch': (p: z.input<typeof StatePatch>, ack?: Ack) => void
  'state:push': (p: z.infer<typeof StatePush>, ack?: Ack) => void
  'chat:send': (p: z.infer<typeof ChatSend>, ack?: Ack) => void
}

export interface ChatMessage {
  id: string
  userId: string
  username: string
  timestamp: string
  type: 'message' | 'roll'
  text?: string
  notation?: string
  rolls?: number[]
  total?: number
}

export interface ServerToClient {
  // resposta ao join e, para emissões sem ack, a patch/push defasado (C11)
  'state:init': (p: { state: BoardState; version: number }) => void
  'token:moved': (p: { tokenId: string; x: number; y: number; movedBy: string; version: number }) => void
  'token:added': (p: { token: Token; version: number; from: string }) => void
  'token:removed': (p: { tokenId: string; version: number; from: string }) => void
  'state:patched': (p: { patch: Partial<BoardState>; version: number; from: string }) => void
  // `fromUserId: null` = escrita do próprio servidor (ex.: token garantido ao iniciar/entrar na sessão)
  'state:synced': (p: { state: BoardState; version: number; fromUserId: string | null }) => void
  'chat:receive': (p: ChatMessage) => void
  // só para emissões sem ack
  error: (p: { message: string; code?: string }) => void
}
