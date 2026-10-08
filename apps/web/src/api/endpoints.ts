import type {
  AuthResponse,
  BoardState,
  CampaignCharacterInput,
  CampaignCharacterUpdate,
  CampaignImportInput,
  CampaignInput,
  CampaignUpdate,
  CharacterTemplateInput,
  CharacterTemplateUpdate,
  ContentInput,
  ContentType,
  ImageMimeType,
  ImportLibraryInput,
  ImportUpdate,
  InventoryInput,
  InventoryUpdate,
  JournalInput,
  JournalUpdate,
  LibraryInput,
  LibraryQuery,
  LibraryUpdate,
  LikeTarget,
  LoginInput,
  RegisterInput,
  ReviewInput,
  ReviewUpdate,
  SceneInput,
  SceneTokenInput,
  SceneTokenUpdate,
  SceneUpdate,
  SessionInput,
  UpdateUserInput,
  UploadFolder,
} from '@scrollforge/shared'
import type { z } from 'zod'
import { request } from './client'
import type {
  BoardSnapshot,
  Campaign,
  CampaignCharacter,
  CampaignImport,
  CharacterTemplate,
  ContentOf,
  InventoryEntry,
  InviteCode,
  JournalNote,
  Library,
  LibraryDetail,
  Paginated,
  Review,
  RpgSystem,
  Scene,
  SceneToken,
  Session,
  User,
} from './types'

/** Corpo de requisição = entrada do schema Zod (campos com default ficam opcionais). */
type In<T extends z.ZodTypeAny> = z.input<T>

const PLURAL = { creature: 'creatures', item: 'items', spell: 'spells', map: 'maps' } as const

export const authApi = {
  login: (body: In<typeof LoginInput>) => request<AuthResponse>('POST', '/auth/login', body),
  register: (body: In<typeof RegisterInput>) => request<AuthResponse>('POST', '/users', body),
  me: () => request<User>('GET', '/users/me'),
  updateMe: (body: In<typeof UpdateUserInput>) => request<User>('PATCH', '/users/me', body),
  deleteMe: () => request<void>('DELETE', '/users/me'),
}

export const inviteCodesApi = {
  list: () => request<InviteCode[]>('GET', '/invite-codes'),
  create: () => request<InviteCode>('POST', '/invite-codes'),
}

export const rpgSystemsApi = {
  list: () => request<RpgSystem[]>('GET', '/rpg-systems'),
}

/** RF-U01: o binário vai direto do navegador para o R2/MinIO; a API só assina. Devolve a chave. */
export async function uploadImage(file: File, subfolder: z.infer<typeof UploadFolder>, existingKey?: string | null) {
  const { key, uploadUrl } = await request<{ key: string; uploadUrl: string }>('POST', '/uploads/presign', {
    filename: file.name,
    contentType: file.type as z.infer<typeof ImageMimeType>,
    subfolder,
    existingKey: existingKey ?? undefined,
  })
  const res = await fetch(uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } })
  if (!res.ok) throw new Error('Falha ao enviar a imagem.')
  return key
}

export const templatesApi = {
  list: () => request<CharacterTemplate[]>('GET', '/character-templates'),
  get: (id: string) => request<CharacterTemplate>('GET', `/character-templates/${id}`),
  create: (body: In<typeof CharacterTemplateInput>) => request<CharacterTemplate>('POST', '/character-templates', body),
  update: (id: string, body: In<typeof CharacterTemplateUpdate>) =>
    request<CharacterTemplate>('PATCH', `/character-templates/${id}`, body),
  remove: (id: string) => request<void>('DELETE', `/character-templates/${id}`),
}

export const campaignsApi = {
  list: (includeArchived = false) =>
    request<Campaign[]>('GET', '/campaigns', undefined, { includeArchived: includeArchived || undefined }),
  get: (id: string) => request<Campaign>('GET', `/campaigns/${id}`),
  create: (body: In<typeof CampaignInput>) => request<Campaign>('POST', '/campaigns', body),
  update: (id: string, body: In<typeof CampaignUpdate>) => request<Campaign>('PATCH', `/campaigns/${id}`, body),
  remove: (id: string, deleteLibrary = false) =>
    request<void>('DELETE', `/campaigns/${id}`, undefined, { deleteLibrary: deleteLibrary || undefined }),
  join: (inviteCode: string) => request<Campaign>('POST', '/campaigns/join', { inviteCode }),
  leave: (id: string) => request<void>('DELETE', `/campaigns/${id}/leave`),

  // Importações (RF-M)
  imports: (id: string) => request<CampaignImport[]>('GET', `/campaigns/${id}/imports`),
  importContent: (id: string, body: In<typeof CampaignImportInput>) =>
    request<CampaignImport>('POST', `/campaigns/${id}/import`, body),
  importLibrary: (id: string, body: In<typeof ImportLibraryInput>) =>
    request<{ importedCount: number; privateLibraryId: string }>('POST', `/campaigns/${id}/import-library`, body),
  updateImport: (id: string, importId: string, body: In<typeof ImportUpdate>) =>
    request<CampaignImport>('PATCH', `/campaigns/${id}/imports/${importId}`, body),
  removeImport: (id: string, importId: string) => request<void>('DELETE', `/campaigns/${id}/imports/${importId}`),
  removeLibraryImports: (id: string, libraryId: string) =>
    request<{ removedCount: number }>('DELETE', `/campaigns/${id}/imports/by-library/${libraryId}`),
}

export const charactersApi = {
  list: (cid: string) => request<CampaignCharacter[]>('GET', `/campaigns/${cid}/characters`),
  get: (cid: string, id: string) => request<CampaignCharacter>('GET', `/campaigns/${cid}/characters/${id}`),
  create: (cid: string, body: In<typeof CampaignCharacterInput>) =>
    request<CampaignCharacter>('POST', `/campaigns/${cid}/characters`, body),
  update: (cid: string, id: string, body: In<typeof CampaignCharacterUpdate>) =>
    request<CampaignCharacter>('PATCH', `/campaigns/${cid}/characters/${id}`, body),
  remove: (cid: string, id: string) => request<void>('DELETE', `/campaigns/${cid}/characters/${id}`),

  inventory: (cid: string, id: string) => request<InventoryEntry[]>('GET', `/campaigns/${cid}/characters/${id}/inventory`),
  addItem: (cid: string, id: string, body: In<typeof InventoryInput>) =>
    request<InventoryEntry[]>('POST', `/campaigns/${cid}/characters/${id}/inventory`, body),
  updateItem: (cid: string, id: string, entryId: string, body: In<typeof InventoryUpdate>) =>
    request<InventoryEntry>('PATCH', `/campaigns/${cid}/characters/${id}/inventory/${entryId}`, body),
  removeItem: (cid: string, id: string, entryId: string) =>
    request<void>('DELETE', `/campaigns/${cid}/characters/${id}/inventory/${entryId}`),

  journal: (cid: string, id: string) => request<JournalNote[]>('GET', `/campaigns/${cid}/characters/${id}/journal`),
  createNote: (cid: string, id: string, body: In<typeof JournalInput>) =>
    request<JournalNote>('POST', `/campaigns/${cid}/characters/${id}/journal`, body),
  updateNote: (cid: string, id: string, noteId: string, body: In<typeof JournalUpdate>) =>
    request<JournalNote>('PATCH', `/campaigns/${cid}/characters/${id}/journal/${noteId}`, body),
  removeNote: (cid: string, id: string, noteId: string) =>
    request<void>('DELETE', `/campaigns/${cid}/characters/${id}/journal/${noteId}`),
}

export const sessionsApi = {
  list: (cid: string) => request<Session[]>('GET', `/campaigns/${cid}/sessions`),
  get: (cid: string, id: string) => request<Session>('GET', `/campaigns/${cid}/sessions/${id}`),
  create: (cid: string, body: In<typeof SessionInput>) => request<Session>('POST', `/campaigns/${cid}/sessions`, body),
  update: (cid: string, id: string, body: In<typeof SessionInput>) =>
    request<Session>('PATCH', `/campaigns/${cid}/sessions/${id}`, body),
  remove: (cid: string, id: string) => request<void>('DELETE', `/campaigns/${cid}/sessions/${id}`),
  start: (cid: string, id: string) => request<Session>('PATCH', `/campaigns/${cid}/sessions/${id}/start`),
  end: (cid: string, id: string) => request<Session>('PATCH', `/campaigns/${cid}/sessions/${id}/end`),
  join: (cid: string, id: string) => request<Session>('PATCH', `/campaigns/${cid}/sessions/${id}/join`),
  leave: (cid: string, id: string) => request<Session>('PATCH', `/campaigns/${cid}/sessions/${id}/leave`),
}

export const boardApi = {
  get: (cid: string, sid: string) => request<BoardSnapshot>('GET', `/campaigns/${cid}/sessions/${sid}/board-state`),
  save: (cid: string, sid: string, state: BoardState, baseVersion: number) =>
    request<BoardSnapshot>('PUT', `/campaigns/${cid}/sessions/${sid}/board-state`, { state, baseVersion }),
}

export const scenesApi = {
  list: (cid: string, sid: string) => request<Scene[]>('GET', `/campaigns/${cid}/sessions/${sid}/scenes`),
  create: (cid: string, sid: string, body: In<typeof SceneInput>) =>
    request<Scene>('POST', `/campaigns/${cid}/sessions/${sid}/scenes`, body),
  update: (cid: string, sid: string, id: string, body: In<typeof SceneUpdate>) =>
    request<Scene>('PATCH', `/campaigns/${cid}/sessions/${sid}/scenes/${id}`, body),
  remove: (cid: string, sid: string, id: string) =>
    request<void>('DELETE', `/campaigns/${cid}/sessions/${sid}/scenes/${id}`),
  activate: (cid: string, sid: string, id: string) =>
    request<Scene>('POST', `/campaigns/${cid}/sessions/${sid}/scenes/${id}/activate`),
  addToken: (cid: string, sid: string, id: string, body: In<typeof SceneTokenInput>) =>
    request<SceneToken>('POST', `/campaigns/${cid}/sessions/${sid}/scenes/${id}/tokens`, body),
  updateToken: (cid: string, sid: string, id: string, tokenId: string, body: In<typeof SceneTokenUpdate>) =>
    request<SceneToken>('PATCH', `/campaigns/${cid}/sessions/${sid}/scenes/${id}/tokens/${tokenId}`, body),
  removeToken: (cid: string, sid: string, id: string, tokenId: string) =>
    request<void>('DELETE', `/campaigns/${cid}/sessions/${sid}/scenes/${id}/tokens/${tokenId}`),
}

export const librariesApi = {
  list: (query: Partial<In<typeof LibraryQuery>> = {}) =>
    request<Paginated<Library>>('GET', '/libraries', undefined, query),
  get: (id: string) => request<LibraryDetail>('GET', `/libraries/${id}`),
  create: (body: In<typeof LibraryInput>) => request<Library>('POST', '/libraries', body),
  update: (id: string, body: In<typeof LibraryUpdate>) => request<Library>('PATCH', `/libraries/${id}`, body),
  remove: (id: string) => request<void>('DELETE', `/libraries/${id}`),
}

/** RF-B02/B08: o mesmo CRUD para os quatro tipos de conteúdo. */
export const contentApi = {
  list: <T extends ContentType>(type: T, lid: string, query: { page?: number; perPage?: number; q?: string; tags?: string } = {}) =>
    request<Paginated<ContentOf<T>>>('GET', `/libraries/${lid}/${PLURAL[type]}`, undefined, query),
  get: <T extends ContentType>(type: T, lid: string, id: string) =>
    request<ContentOf<T>>('GET', `/libraries/${lid}/${PLURAL[type]}/${id}`),
  create: <T extends ContentType>(type: T, lid: string, body: In<(typeof ContentInput)[T]>) =>
    request<ContentOf<T>>('POST', `/libraries/${lid}/${PLURAL[type]}`, body),
  update: <T extends ContentType>(type: T, lid: string, id: string, body: Partial<In<(typeof ContentInput)[T]>>) =>
    request<ContentOf<T>>('PATCH', `/libraries/${lid}/${PLURAL[type]}/${id}`, body),
  remove: (type: ContentType, lid: string, id: string) =>
    request<void>('DELETE', `/libraries/${lid}/${PLURAL[type]}/${id}`),
}

type Target = z.infer<typeof LikeTarget>

export const marketplaceApi = {
  like: (contentId: string, contentType: Target = 'library') =>
    request<unknown>('POST', '/marketplace-likes', { contentType, contentId }),
  unlike: (contentId: string, contentType: Target = 'library') =>
    request<void>('DELETE', `/marketplace-likes/${contentId}`, undefined, { contentType }),
  reviews: (contentId: string, page = 1, contentType: Target = 'library') =>
    request<Paginated<Review>>('GET', '/marketplace-reviews', undefined, { contentType, contentId, page }),
  review: (body: In<typeof ReviewInput>) => request<Review>('POST', '/marketplace-reviews', body),
  updateReview: (id: string, body: In<typeof ReviewUpdate>) => request<Review>('PATCH', `/marketplace-reviews/${id}`, body),
  removeReview: (id: string) => request<void>('DELETE', `/marketplace-reviews/${id}`),
}
