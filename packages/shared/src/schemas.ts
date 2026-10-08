import { z } from 'zod'
import {
  AttributeBehavior,
  AttributeGroup,
  AttributeInputType,
  GridType,
  ImageMimeType,
  InviteCodeStatus,
  CampaignStatus,
  ContentType,
  ItemCategory,
  LibrarySort,
  LikeTarget,
  Visibility,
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
export const DiceNotation = z.string().regex(/^[1-9]\d?d(4|6|8|10|12|20|100)([+-]\d{1,3})?$/)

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
// `inputType` (e não `type`) para casar com `AttributeDefinition` e com o seed do doc 07 §4.
export const SchemaField = z.object({
  key: z.string(),
  label: z.string(),
  inputType: SchemaFieldType,
  required: z.boolean().optional(),
  options: z.array(z.string()).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  defaultValue: z.unknown().optional(),
  group: z.string().optional(),
  category: z.string().optional(), // itens: agrupa por categoria de item
  hint: z.string().optional(),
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

// --- Fase 3: fichas, campanhas e personagens ---

// doc 02 §2.4.1 — mesmo hash em ficha, personagem de campanha e criatura.
export const CharacterToken = z.object({
  imageKey: z.string().nullable().optional(),
  thumbnailKey: z.string().nullable().optional(),
  borderColor: z.string().nullable().optional(),
  size: z.number().int().min(1).max(4).optional(),
  visibleTo: z.string().optional(),
  offsetX: z.number().optional(),
  offsetY: z.number().optional(),
  crop: z.object({ offsetX: z.number(), offsetY: z.number(), scale: z.number() }).nullable().optional(),
})
export type CharacterToken = z.infer<typeof CharacterToken>

export const CharacterTemplateInput = z.object({
  name: z.string().trim().min(1, 'Nome é obrigatório'),
  systemId: z.string().uuid('Sistema é obrigatório'),
  portraitKey: z.string().nullable().optional(),
  backstory: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  attributeValues: z.record(z.unknown()).default({}),
  token: CharacterToken.default({}),
})
export type CharacterTemplateInput = z.infer<typeof CharacterTemplateInput>

// RF-F04: trocar o sistema limpa os valores, então o PATCH sempre traz o par completo.
export const CharacterTemplateUpdate = CharacterTemplateInput.partial()
export type CharacterTemplateUpdate = z.infer<typeof CharacterTemplateUpdate>

export const CampaignInput = z.object({
  name: z.string().trim().min(1, 'Nome é obrigatório'),
  systemId: z.string().uuid('Sistema é obrigatório'),
  description: z.string().nullable().optional(),
  status: CampaignStatus.optional(),
  maxPlayers: z.number().int().min(1, 'Máximo de jogadores deve ser no mínimo 1').nullable().optional(),
  coverImageKey: z.string().nullable().optional(),
  tags: z.array(z.string().trim().min(1)).max(20).default([]),
})
export type CampaignInput = z.infer<typeof CampaignInput>

export const CampaignUpdate = CampaignInput.partial()
export type CampaignUpdate = z.infer<typeof CampaignUpdate>

// RF-C01: 8 alfanuméricos maiúsculos.
export const CAMPAIGN_INVITE_PATTERN = /^[A-Z0-9]{8}$/
export const JoinCampaignInput = z.object({ inviteCode: z.string().trim().toUpperCase() })
export type JoinCampaignInput = z.infer<typeof JoinCampaignInput>

export const CampaignCharacterInput = z.object({
  templateId: z.string().uuid('Ficha é obrigatória'),
  currentHp: z.number().int().nullable().optional(),
  notes: z.string().nullable().optional(),
})
export type CampaignCharacterInput = z.infer<typeof CampaignCharacterInput>

export const CampaignCharacterUpdate = z.object({
  templateId: z.string().uuid().optional(), // só o Mestre (RF-P04)
  currentHp: z.number().int().nullable().optional(),
  notes: z.string().nullable().optional(),
  token: CharacterToken.optional(),
})
export type CampaignCharacterUpdate = z.infer<typeof CampaignCharacterUpdate>

// --- Fase 4: bibliotecas, marketplace e importações ---

const Tags = z.array(z.string().trim().min(1)).max(30).default([])

export const LibraryInput = z.object({
  name: z.string().trim().min(1, 'Nome é obrigatório'),
  description: z.string().nullable().optional(),
  thumbnailKey: z.string().nullable().optional(),
  iconKey: z.string().nullable().optional(),
  systemId: z.string().uuid().nullable().optional(), // nulo = biblioteca genérica
  visibility: Visibility.default('public'),
  tags: Tags,
})
export type LibraryInput = z.infer<typeof LibraryInput>

export const LibraryUpdate = LibraryInput.partial()
export type LibraryUpdate = z.infer<typeof LibraryUpdate>

// RF-B05. `systemId=generic` filtra bibliotecas sem sistema; `tags` é csv com match exato.
export const LibraryQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(20),
  sort: LibrarySort.default('newest'),
  q: z.string().trim().min(1).optional(),
  systemId: z.string().optional(),
  tags: z.string().optional(),
  creatorId: z.string().uuid().optional(),
  liked: z.enum(['true', 'false']).optional(),
})
export type LibraryQuery = z.infer<typeof LibraryQuery>

export const ContentQuery = LibraryQuery.pick({ page: true, perPage: true, q: true, tags: true })
export type ContentQuery = z.infer<typeof ContentQuery>

// RF-B02/B03: `stats` é dirigido pelo schema do sistema; o resto é livre por design.
export const SystemAdaptationInput = z.object({
  systemId: z.string().uuid().nullable().optional(),
  systemName: z.string().nullable().optional(),
  stats: z.record(z.unknown()).default({}),
  actions: z.array(z.record(z.unknown())).default([]),
  specialAbilities: z.array(z.record(z.unknown())).default([]),
  defenses: z.record(z.unknown()).default({}),
  lootTable: z.array(z.record(z.unknown())).default([]),
})
export type SystemAdaptationInput = z.infer<typeof SystemAdaptationInput>

const contentBase = {
  name: z.string().trim().min(1, 'Nome é obrigatório'),
  description: z.string().nullable().optional(),
  thumbnailKey: z.string().nullable().optional(),
  tags: Tags,
  visibility: Visibility.default('public'),
}
const adaptations = { systemAdaptations: z.array(SystemAdaptationInput).default([]) }

export const LibraryCreatureInput = z.object({
  ...contentBase,
  ...adaptations,
  lore: z.string().nullable().optional(),
  visualDescription: z.string().nullable().optional(),
  personality: z.string().nullable().optional(),
  token: CharacterToken.default({}),
  size: z.number().int().min(1).max(4).default(1),
})

export const LibraryItemInput = z.object({
  ...contentBase,
  ...adaptations,
  category: ItemCategory.nullable().optional(),
  starterItem: z.boolean().default(false),
})

export const LibrarySpellInput = z.object({ ...contentBase, ...adaptations })

export const LibraryMapInput = z.object({
  ...contentBase,
  imageKey: z.string().min(1, 'Imagem é obrigatória'),
  gridType: GridType.default('square'),
  gridCellSizePx: z.number().int().min(20).max(200).default(70),
})

/** Um schema por `contentType` (C4: sempre singular). */
export const ContentInput = {
  creature: LibraryCreatureInput,
  item: LibraryItemInput,
  spell: LibrarySpellInput,
  map: LibraryMapInput,
} as const

export const ContentUpdate = {
  creature: LibraryCreatureInput.partial(),
  item: LibraryItemInput.partial(),
  spell: LibrarySpellInput.partial(),
  map: LibraryMapInput.partial(),
} as const

// RF-B07 / RN-12: uma curtida e uma avaliação por usuário por conteúdo.
export const LikeInput = z.object({ contentType: LikeTarget.default('library'), contentId: z.string().uuid() })
export type LikeInput = z.infer<typeof LikeInput>

export const ReviewInput = z.object({
  contentType: LikeTarget.default('library'),
  contentId: z.string().uuid(),
  rating: z.number().int().min(1, 'Nota deve ser entre 1 e 5').max(5, 'Nota deve ser entre 1 e 5'),
  comment: z.string().nullable().optional(),
})
export type ReviewInput = z.infer<typeof ReviewInput>

export const ReviewUpdate = ReviewInput.pick({ rating: true, comment: true }).partial()
export type ReviewUpdate = z.infer<typeof ReviewUpdate>

export const ReviewQuery = z.object({
  contentType: LikeTarget.default('library'),
  contentId: z.string().uuid(),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(20),
})
export type ReviewQuery = z.infer<typeof ReviewQuery>

// RF-M04 / C12: `customName` e `overrides` são aplicados na cópia da biblioteca privada.
export const CampaignImportInput = z.object({
  contentType: ContentType,
  contentId: z.string().uuid(),
  customName: z.string().trim().min(1).nullable().optional(),
  overrides: z.record(z.unknown()).nullable().optional(),
})
export type CampaignImportInput = z.infer<typeof CampaignImportInput>

// RF-M01: biblioteca inteira ou itens selecionados.
export const ImportLibraryInput = z
  .object({
    libraryId: z.string().uuid(),
    mode: z.enum(['full', 'partial']).default('full'),
    itemIds: z.array(z.object({ type: ContentType, id: z.string().uuid() })).default([]),
  })
  .refine((v) => v.mode === 'full' || v.itemIds.length > 0, {
    message: 'Selecione ao menos um item para importar.',
    path: ['itemIds'],
  })
export type ImportLibraryInput = z.infer<typeof ImportLibraryInput>

// RF-M06: só o Mestre marca item inicial.
export const ImportUpdate = z.object({
  starter: z.boolean().optional(),
  starterQuantity: z.number().int().min(1, 'Quantidade deve ser no mínimo 1').nullable().optional(),
})
export type ImportUpdate = z.infer<typeof ImportUpdate>

export const InventoryInput = z.object({
  importId: z.string().uuid(),
  quantity: z.number().int().min(1, 'Quantidade deve ser no mínimo 1').default(1),
})
export type InventoryInput = z.infer<typeof InventoryInput>

export const InventoryUpdate = z.object({
  equipped: z.boolean().optional(),
  quantity: z.number().int().min(1, 'Quantidade deve ser no mínimo 1').optional(),
  notes: z.string().nullable().optional(),
})
export type InventoryUpdate = z.infer<typeof InventoryUpdate>

// RF-I04: título até 200 caracteres.
export const JournalInput = z.object({
  title: z.string().trim().min(1, 'Título é obrigatório.').max(200, 'Título deve ter no máximo 200 caracteres'),
  content: z.string().default(''),
})
export type JournalInput = z.infer<typeof JournalInput>

export const JournalUpdate = JournalInput.partial().extend({ pinned: z.boolean().optional() })
export type JournalUpdate = z.infer<typeof JournalUpdate>

// --- Fase 5: sessões, cenas e tabuleiro ---

/** C10: board state de sessão sem estado salvo. */
export const EMPTY_BOARD_STATE: BoardState = {
  grid: { type: 'square', cellSizePx: 70, visible: true },
  mapImageKey: null,
  tokens: [],
}

// RF-Se01: tudo opcional; `sessionNumber` é do servidor.
export const SessionInput = z.object({
  title: z.string().trim().nullable().optional(),
  summary: z.string().nullable().optional(),
  scheduledAt: z.string().datetime({ offset: true }).nullable().optional(),
})
export type SessionInput = z.infer<typeof SessionInput>

export const SessionUpdate = SessionInput
export type SessionUpdate = z.infer<typeof SessionUpdate>

const CellSize = z.number().int().min(20).max(200)

// doc 02 §2.9.1 com colunas planas (doc 06 §3).
export const SceneTokenInput = z.object({
  type: TokenType.default('creature'),
  label: z.string().trim().min(1, 'Nome do token é obrigatório'),
  characterId: z.string().uuid().nullable().optional(),
  importId: z.string().uuid().nullable().optional(),
  size: z.number().int().min(1).max(4).default(1),
  visibleTo: z.string().default('all'),
  thumbnailKey: z.string().nullable().optional(),
  x: z.number().int().default(0),
  y: z.number().int().default(0),
  combatState: z.object({ hpCurrent: z.number().int(), hpMax: z.number().int() }).nullable().optional(),
})
export type SceneTokenInput = z.infer<typeof SceneTokenInput>

export const SceneTokenUpdate = SceneTokenInput.omit({ type: true, characterId: true, importId: true }).partial()
export type SceneTokenUpdate = z.infer<typeof SceneTokenUpdate>

export const SceneInput = z.object({
  name: z.string().trim().min(1).optional(), // default "Cena N"
  mapImageKey: z.string().nullable().optional(),
  gridType: GridType.optional(),
  gridCellSizePx: CellSize.optional(),
  spawnX: z.number().int().optional(),
  spawnY: z.number().int().optional(),
  settings: z.record(z.unknown()).optional(),
})
export type SceneInput = z.infer<typeof SceneInput>

// `tokens` substitui a lista inteira (RF-T04: salvar a cena antes de trocar).
export const SceneUpdate = SceneInput.extend({
  position: z.number().int().min(0).optional(),
  tokens: z.array(SceneTokenInput).optional(),
})
export type SceneUpdate = z.infer<typeof SceneUpdate>
