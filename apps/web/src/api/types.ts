// Formatos das respostas da API (espelham os `toJson` de apps/api). Entradas vêm de @scrollforge/shared.
import type {
  BoardState,
  CampaignStatus,
  CharacterToken,
  ContentType,
  GridType,
  ItemCategory,
  MemberRole,
  SessionStatus,
  TokenType,
  Visibility,
} from '@scrollforge/shared'

export type { InviteCode, RpgSystem, User, AttributeDefinition, SchemaField } from '@scrollforge/shared'

export type ISODate = string

export interface Paginated<T> {
  data: T[]
  total: number
  page: number
  perPage: number
}

export type TokenJson = CharacterToken & { imageUrl: string | null; thumbnailUrl: string | null }

export interface CharacterTemplate {
  id: string
  name: string
  systemId: string
  systemName: string | null
  portraitKey: string | null
  portraitUrl: string | null
  backstory: string | null
  notes: string | null
  attributeValues: Record<string, unknown>
  token: TokenJson
  createdAt: ISODate
  updatedAt: ISODate
}

export interface CampaignMemberJson {
  id: string
  username: string | null
  avatarUrl: string | null
  role: MemberRole
  memberSince: ISODate
}

export interface Campaign {
  id: string
  name: string
  description: string | null
  systemId: string
  systemName: string | null
  ownerId: string
  inviteCode: string | null // C7: só o Mestre recebe
  status: CampaignStatus
  maxPlayers: number | null
  coverImageKey: string | null
  coverImageUrl: string | null
  tags: string[]
  memberCount: number
  isOwner: boolean
  createdAt: ISODate
  updatedAt: ISODate
  // só na lista: o início e os cards mostram a mesa
  nextSession?: { id: string; sessionNumber: number; title: string | null; status: SessionStatus; scheduledAt: ISODate | null } | null
  players?: { id: string; username: string | null; avatarUrl: string | null }[]
  // só no detalhe
  members?: CampaignMemberJson[]
  owner?: { id: string; username: string; avatarUrl: string | null } | null
}

export interface CampaignCharacter {
  id: string
  campaignId: string
  ownerId: string
  templateId: string
  systemId: string
  characterName: string
  characterDisplayName: string
  systemName: string
  portraitUrl: string | null
  token: TokenJson
  currentHp: number | null
  maxHp: number | null
  notes: string | null
  isMine: boolean
  createdAt: ISODate
  updatedAt: ISODate
  // só no detalhe
  ownerUsername?: string | null
  attributeValues?: Record<string, unknown>
}

export interface SystemAdaptation {
  id: string
  systemId: string | null
  systemName: string | null
  stats: Record<string, unknown>
  actions: Record<string, unknown>[]
  specialAbilities: Record<string, unknown>[]
  defenses: Record<string, unknown>
  lootTable: Record<string, unknown>[]
}

interface ContentBase {
  id: string
  libraryId: string
  creatorId: string
  sourceId: string | null
  name: string
  description: string | null
  thumbnailKey: string | null
  thumbnailUrl: string | null
  tags: string[]
  visibility: Visibility
  importsCount: number
  createdAt: ISODate
  updatedAt: ISODate
}

export interface LibraryCreature extends ContentBase {
  contentType: 'creature'
  lore: string | null
  visualDescription: string | null
  personality: string | null
  size: number
  token: TokenJson
  systemAdaptations: SystemAdaptation[]
}

export interface LibraryItem extends ContentBase {
  contentType: 'item'
  category: ItemCategory | null
  starterItem: boolean
  systemAdaptations: SystemAdaptation[]
}

export interface LibrarySpell extends ContentBase {
  contentType: 'spell'
  systemAdaptations: SystemAdaptation[]
}

export interface LibraryMap extends ContentBase {
  contentType: 'map'
  imageKey: string
  imageUrl: string | null
  gridType: GridType
  gridCellSizePx: number
}

export type LibraryContent = LibraryCreature | LibraryItem | LibrarySpell | LibraryMap
export type ContentOf<T extends ContentType> = Extract<LibraryContent, { contentType: T }>

export interface Library {
  id: string
  name: string
  description: string | null
  creatorId: string
  creatorUsername: string | null
  systemId: string | null
  visibility: Visibility
  tags: string[]
  thumbnailKey: string | null
  thumbnailUrl: string | null
  iconKey: string | null
  iconUrl: string | null
  likesCount: number
  reviewsCount: number
  reviewsAvg: number
  importsCount: number
  isMine: boolean
  liked: boolean
  /** só na listagem: conteúdo visível por tipo */
  counts?: { creatures: number; items: number; spells: number; maps: number }
  // só na lista: miniaturas do conteúdo para a capa em mosaico
  previews?: string[]
  createdAt: ISODate
  updatedAt: ISODate
}

export interface LibraryDetail extends Library {
  contents: { creatures: LibraryCreature[]; items: LibraryItem[]; spells: LibrarySpell[]; maps: LibraryMap[] }
}

export interface Review {
  id: string
  userId: string
  username: string | null
  avatarUrl: string | null
  contentType: string
  contentId: string
  rating: number
  comment: string | null
  createdAt: ISODate
  updatedAt: ISODate
}

export interface CampaignImport {
  id: string
  contentType: ContentType
  contentId: string
  name: string
  thumbnailUrl: string | null
  imageUrl: string | null
  content: LibraryContent | null
  libraryId: string | null
  libraryName: string | null
  libraryIconUrl: string | null
  libraryTotalCount: number | null
  importMode: 'full' | 'partial' | 'direct'
  customName: string | null
  overrides: Record<string, unknown> | null
  starter: boolean
  starterQuantity: number | null
  importedById: string
  createdAt: ISODate
}

export interface InventoryEntry {
  id: string
  importId: string
  name: string
  quantity: number
  equipped: boolean
  notes: string | null
  thumbnailUrl: string | null
}

export interface JournalNote {
  id: string
  characterId: string
  title: string
  content: string
  pinned: boolean
  createdAt: ISODate
  updatedAt: ISODate
}

export interface Session {
  id: string
  campaignId: string
  sessionNumber: number
  title: string | null
  summary: string | null
  status: SessionStatus
  scheduledAt: ISODate | null
  startedAt: ISODate | null
  endedAt: ISODate | null
  durationMin: number | null
  activeSceneId: string | null
  attendeeCount: number
  isAttending: boolean
  attendees: { id: string; username: string; avatarUrl: string | null; isGm: boolean }[]
  createdAt: ISODate
  updatedAt: ISODate
}

export interface SceneToken {
  id: string
  type: TokenType
  label: string
  characterId: string | null
  importId: string | null
  size: number
  visibleTo: string
  thumbnailKey: string | null
  thumbnailUrl: string | null
  x: number
  y: number
  combatState: { hpCurrent: number; hpMax: number } | null
}

export interface Scene {
  id: string
  sessionId: string
  campaignId: string
  name: string
  position: number
  isActive: boolean
  mapImageKey: string | null
  mapImageUrl: string | null
  gridType: GridType
  gridCellSizePx: number
  spawnX: number
  spawnY: number
  settings: Record<string, unknown>
  tokens: SceneToken[]
  createdAt: ISODate
  updatedAt: ISODate
}

export interface BoardSnapshot {
  sessionId: string
  campaignId: string
  state: BoardState
  version: number
  updatedAt?: ISODate | null
}
