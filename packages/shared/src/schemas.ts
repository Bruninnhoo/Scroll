import { z } from 'zod'
import {
  AttributeBehavior,
  AttributeGroup,
  AttributeInputType,
  GridType,
  ImageMimeType,
  InviteCodeStatus,
  SchemaFieldType,
  TokenType,
  UploadFolder,
} from './enums.js'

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

// --- Fase 2: identidade ---
// C6 camelCase, C2 sem wrapper, C17 email normalizado.
const Email = z.string().trim().toLowerCase().email('Email inválido')
const Password = z.string().min(8, 'Senha deve ter no mínimo 8 caracteres')
const Username = z
  .string()
  .trim()
  .min(3, 'Nome de usuário deve ter entre 3 e 30 caracteres')
  .max(30, 'Nome de usuário deve ter entre 3 e 30 caracteres')

export const LoginInput = z.object({ email: Email, password: z.string().min(1) })
export type LoginInput = z.infer<typeof LoginInput>

export const RegisterInput = z.object({
  username: Username,
  email: Email,
  password: Password,
  avatarKey: z.string().nullable().optional(),
  inviteCode: z.string().trim().min(1, 'Código de convite é obrigatório'),
})
export type RegisterInput = z.infer<typeof RegisterInput>

export const UpdateUserInput = z
  .object({
    username: Username.optional(),
    email: Email.optional(),
    password: Password.optional(),
    avatarKey: z.string().nullable().optional(),
    currentPassword: z.string().optional(),
  })
  .strict()
export type UpdateUserInput = z.infer<typeof UpdateUserInput>

export const User = z.object({
  id: z.string().uuid(),
  username: z.string(),
  email: z.string(),
  avatarKey: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  createdAt: z.date().or(z.string()),
})
export type User = z.infer<typeof User>

export const AuthResponse = z.object({ token: z.string(), user: User })
export type AuthResponse = z.infer<typeof AuthResponse>

// RF-A02: INV-XXXXXX, 1 h, usos ilimitados.
export const INVITE_CODE_PATTERN = /^INV-[A-Z0-9]{6}$/
export const INVITE_CODE_TTL_MS = 60 * 60 * 1000

export const InviteCode = z.object({
  id: z.string().uuid(),
  code: z.string().regex(INVITE_CODE_PATTERN),
  status: InviteCodeStatus,
  usesCount: z.number().int(),
  createdAt: z.date().or(z.string()),
  expiresAt: z.date().or(z.string()),
})
export type InviteCode = z.infer<typeof InviteCode>

// RF-S02: definição de atributo dirige a ficha inteira.
export const AttributeDefinition = z.object({
  key: z.string(),
  label: z.string(),
  group: AttributeGroup,
  inputType: AttributeInputType,
  required: z.boolean(),
  defaultValue: z.unknown().nullable(),
  min: z.number().int().nullable(),
  max: z.number().int().nullable(),
  options: z.array(z.string()),
  behavior: AttributeBehavior,
  rollable: z.boolean(),
  position: z.number().int(),
})
export type AttributeDefinition = z.infer<typeof AttributeDefinition>

// Campo de esquema de criatura/item/magia (creatureSchema, itemSchema, spellSchema).
export const SchemaField = z.object({
  key: z.string(),
  label: z.string(),
  type: SchemaFieldType,
  required: z.boolean().optional(),
  options: z.array(z.string()).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  group: z.string().optional(),
})
export type SchemaField = z.infer<typeof SchemaField>

export const RpgSystem = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  attributeDefinitions: z.array(AttributeDefinition),
  creatureSchema: z.array(SchemaField),
  itemSchema: z.array(SchemaField),
  spellSchema: z.array(SchemaField),
})
export type RpgSystem = z.infer<typeof RpgSystem>

// RF-U01/U02: presign de PUT; `existingKey` reaproveita a chave (substituição in-place).
export const PresignInput = z.object({
  filename: z.string().min(1),
  contentType: ImageMimeType,
  subfolder: UploadFolder.default('images'),
  existingKey: z.string().optional(),
})
export type PresignInput = z.infer<typeof PresignInput>

export const PresignResponse = z.object({ key: z.string(), uploadUrl: z.string().url() })
export type PresignResponse = z.infer<typeof PresignResponse>
