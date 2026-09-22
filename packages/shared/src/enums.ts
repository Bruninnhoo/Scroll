import { z } from 'zod'

// doc 02 §3. contentType sempre singular (C4).
export const CampaignStatus = z.enum(['active', 'on_hiatus', 'finished', 'archived'])
export const SessionStatus = z.enum(['scheduled', 'active', 'ended'])
export const InviteCodeStatus = z.enum(['active', 'expired'])
export const Visibility = z.enum(['public', 'private', 'unlisted'])
export const ContentType = z.enum(['creature', 'item', 'spell', 'map'])
export const LikeTarget = z.enum([...ContentType.options, 'library'])
export const ImportMode = z.enum(['full', 'partial', 'direct'])
export const ItemCategory = z.enum(['weapon', 'armor', 'potion', 'scroll', 'wondrous', 'consumable', 'misc'])
export const MapType = z.enum(['battle_map', 'world_map', 'dungeon', 'city'])
export const CreatureActionType = z.enum(['attack', 'ability', 'reaction', 'legendary'])
export const GridType = z.enum(['none', 'square', 'hex'])
export const TokenType = z.enum(['player', 'creature'])
export const MemberRole = z.enum(['gm', 'player'])
export const AttributeGroup = z.enum(['basic', 'ability_scores', 'combat'])
export const AttributeInputType = z.enum(['string', 'integer'])
export const AttributeBehavior = z.enum(['static', 'select', 'combobox'])
export const SchemaFieldType = z.enum([
  'integer',
  'float',
  'string',
  'text',
  'boolean',
  'array',
  'select',
  'multi_select',
])
export const LibrarySort = z.enum(['newest', 'likes', 'reviews', 'imports'])
export const UploadFolder = z.enum([
  'maps',
  'images',
  'thumbnails',
  'avatars',
  'tokens',
  'campaigns',
  'monsters',
  'items',
  'spells',
  'libraries',
])
export const ImageMimeType = z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

export type CampaignStatus = z.infer<typeof CampaignStatus>
export type SessionStatus = z.infer<typeof SessionStatus>
export type Visibility = z.infer<typeof Visibility>
export type ContentType = z.infer<typeof ContentType>
export type ItemCategory = z.infer<typeof ItemCategory>
export type GridType = z.infer<typeof GridType>
export type TokenType = z.infer<typeof TokenType>
export type MemberRole = z.infer<typeof MemberRole>
