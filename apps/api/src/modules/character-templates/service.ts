import type { CharacterTemplate } from '@prisma/client'
import { AttributeDefinition, CharacterToken, validateAttributeValues } from '@scrollforge/shared'
import { ValidationError } from '../../lib/errors.js'
import { prisma } from '../../lib/prisma.js'
import { presignGet } from '../../lib/r2.js'

/** RF-F03: valida os atributos contra as definições do sistema; 404 se o sistema não existe. */
export async function assertValidAttributes(systemId: string, attributeValues: Record<string, unknown>) {
  const system = await prisma.rpgSystem.findUnique({
    where: { id: systemId },
    include: { attributeDefinitions: { orderBy: { position: 'asc' } } },
  })
  if (!system) throw new ValidationError({ systemId: ['Sistema não encontrado'] })

  const definitions = AttributeDefinition.array().parse(system.attributeDefinitions)
  const errors = validateAttributeValues(definitions, attributeValues)
  if (Object.keys(errors).length) throw new ValidationError(errors)
}

type WithSystem = CharacterTemplate & { system?: { name: string } | null }

/** C18: `*_url` derivados da chave a cada resposta. */
export async function toTemplateJson(template: WithSystem) {
  const token = CharacterToken.parse(template.token ?? {})
  // doc 02 §2.4: retrato vazio cai para a imagem do token.
  const portraitKey = template.portraitKey ?? token.imageKey ?? null
  const [portraitUrl, imageUrl, thumbnailUrl] = await Promise.all([
    presignGet(portraitKey),
    presignGet(token.imageKey),
    presignGet(token.thumbnailKey),
  ])

  return {
    id: template.id,
    name: template.name,
    systemId: template.systemId,
    systemName: template.system?.name ?? null,
    portraitKey,
    portraitUrl,
    backstory: template.backstory,
    notes: template.notes,
    attributeValues: template.attributeValues,
    token: { ...token, imageUrl, thumbnailUrl },
    createdAt: template.createdAt,
    updatedAt: template.updatedAt,
  }
}
