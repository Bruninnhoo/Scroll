import { z } from 'zod'
import { GridType, TokenType } from './enums.js'

// Grid único de mapa, cena e board state (C13).
export const Grid = z.object({
  type: GridType,
  cellSizePx: z.number().int().min(20).max(200),
  visible: z.boolean(),
})
export type Grid = z.infer<typeof Grid>

export const Token = z.object({
  id: z.string().uuid(),
  type: TokenType,
  name: z.string().min(1),
  imageKey: z.string().nullable().optional(),
  x: z.number(),
  y: z.number(),
  sizeCells: z.number().int().min(1).max(4).default(1),
  ownerId: z.string().uuid().nullable().optional(),
})
export type Token = z.infer<typeof Token>

export const BoardState = z.object({
  grid: Grid,
  mapImageKey: z.string().nullable().optional(),
  tokens: z.array(Token),
})
export type BoardState = z.infer<typeof BoardState>

// C5: formato único de erro da API.
export const ApiError = z.object({
  error: z.string(),
  code: z.string().optional(),
  details: z.record(z.array(z.string())).optional(),
})
export type ApiError = z.infer<typeof ApiError>

// Dados do doc 02 §3; rolagem resolvida no servidor (C16).
export const DiceNotation = z.string().regex(/^\d{1,2}d(4|6|8|10|12|20|100)([+-]\d{1,3})?$/)
