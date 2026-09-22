import type { User as DbUser } from '@prisma/client'
import type { User } from '@scrollforge/shared'
import { presignGet } from '../../lib/r2.js'

/** C18: avatarUrl é presigned na resposta; o banco só guarda avatarKey. */
export async function toUserJson(user: DbUser): Promise<User> {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    avatarKey: user.avatarKey,
    avatarUrl: await presignGet(user.avatarKey),
    createdAt: user.createdAt,
  }
}

/** Traduz violação de índice único do Prisma para mensagem pt-BR. */
export function uniqueFieldMessage(target: unknown) {
  const fields = Array.isArray(target) ? target : [String(target)]
  if (fields.includes('username')) return 'Nome de usuário já está em uso'
  if (fields.includes('email')) return 'Email já está em uso'
  return 'Registro duplicado'
}
