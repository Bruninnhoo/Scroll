import { z } from 'zod'
import { BoardState, DiceNotation } from './schemas.js'

// Namespace /board (C11): cliente envia baseVersion, servidor é dono da versão.
export const JoinSession = z.object({ sessionId: z.string().uuid() })
export const TokenMove = z.object({ tokenId: z.string().uuid(), x: z.number(), y: z.number() })
export const StatePatch = z.object({ patch: BoardState.partial(), baseVersion: z.number().int().min(0) })
export const StatePush = z.object({ state: BoardState, baseVersion: z.number().int().min(0) })
export const ChatSend = z.union([
  z.object({ type: z.literal('message'), text: z.string().min(1).max(2000) }),
  z.object({ type: z.literal('roll'), notation: DiceNotation }),
])

export interface ClientToServer {
  join_session: (p: z.infer<typeof JoinSession>) => void
  'token:move': (p: z.infer<typeof TokenMove>) => void
  'state:patch': (p: z.infer<typeof StatePatch>) => void
  'state:push': (p: z.infer<typeof StatePush>) => void
  'chat:send': (p: z.infer<typeof ChatSend>) => void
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
  // também é a resposta a patch/push defasado (C11)
  'state:init': (p: { state: BoardState; version: number }) => void
  'token:moved': (p: { tokenId: string; x: number; y: number; movedBy: string; version: number }) => void
  'state:patched': (p: { patch: Partial<BoardState>; version: number; from: string }) => void
  'state:synced': (p: { state: BoardState; version: number; fromUserId: string }) => void
  'chat:receive': (p: ChatMessage) => void
  error: (p: { message: string; code?: string }) => void
}
