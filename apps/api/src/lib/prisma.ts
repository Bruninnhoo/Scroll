import './env.js'
import { Prisma, PrismaClient } from '@prisma/client'

export const prisma = new PrismaClient()

/** Ponte entre objetos livres (Zod `record`/`unknown`) e as colunas `Json` do Prisma. */
export const json = (value: unknown) => value as Prisma.InputJsonValue
