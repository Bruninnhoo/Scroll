import type { AttributeDefinition, SchemaField } from './schemas.js'

/**
 * RF-F03: valida `attributeValues` contra as definições do sistema.
 * Mesma função no servidor e no formulário (fase 6) — mensagens em pt-BR.
 * Devolve `{ campo: [mensagens] }`, vazio quando válido.
 */
export function validateAttributeValues(
  definitions: AttributeDefinition[],
  values: Record<string, unknown>,
): Record<string, string[]> {
  const errors: Record<string, string[]> = {}
  const add = (key: string, msg: string) => (errors[key] ??= []).push(msg)

  for (const def of definitions) {
    const value = values[def.key]
    const empty = value === undefined || value === null || value === ''

    if (empty) {
      if (def.required) add(def.key, `${def.label} é obrigatório`)
      continue
    }

    if (def.inputType === 'integer') {
      if (typeof value !== 'number' || !Number.isInteger(value)) {
        add(def.key, `${def.label} deve ser um número inteiro`)
        continue
      }
      if (def.min !== null && def.min !== undefined && value < def.min) {
        add(def.key, `${def.label} deve ser no mínimo ${def.min}`)
      }
      if (def.max !== null && def.max !== undefined && value > def.max) {
        add(def.key, `${def.label} deve ser no máximo ${def.max}`)
      }
    } else if (typeof value !== 'string') {
      add(def.key, `${def.label} deve ser texto`)
    } else if (def.behavior === 'select' && def.options.length && !def.options.includes(value)) {
      // `combobox` aceita valor livre; só `select` restringe às opções.
      add(def.key, `${def.label} deve ser uma das opções disponíveis`)
    }
  }

  return errors
}

/**
 * RF-B04: valida `stats` de adaptação contra `creatureSchema`/`itemSchema`/`spellSchema`.
 * Mesma forma de retorno de `validateAttributeValues` — `{ campo: [mensagens] }`.
 */
export function validateSchemaFields(
  fields: SchemaField[],
  values: Record<string, unknown>,
): Record<string, string[]> {
  const errors: Record<string, string[]> = {}
  const add = (key: string, msg: string) => (errors[key] ??= []).push(msg)

  for (const field of fields) {
    const value = values[field.key]
    if (value === undefined || value === null || value === '') {
      if (field.required) add(field.key, `${field.label} é obrigatório`)
      continue
    }

    switch (field.inputType) {
      case 'integer':
      case 'float': {
        if (typeof value !== 'number' || (field.inputType === 'integer' && !Number.isInteger(value))) {
          add(field.key, `${field.label} deve ser um número${field.inputType === 'integer' ? ' inteiro' : ''}`)
          break
        }
        if (field.min !== undefined && value < field.min) add(field.key, `${field.label} deve ser no mínimo ${field.min}`)
        if (field.max !== undefined && value > field.max) add(field.key, `${field.label} deve ser no máximo ${field.max}`)
        break
      }
      case 'boolean':
        if (typeof value !== 'boolean') add(field.key, `${field.label} deve ser verdadeiro ou falso`)
        break
      case 'array':
      case 'multi_select': {
        if (!Array.isArray(value)) {
          add(field.key, `${field.label} deve ser uma lista`)
          break
        }
        if (field.inputType === 'multi_select' && field.options?.length) {
          const invalid = value.filter((v) => typeof v !== 'string' || !field.options?.includes(v))
          if (invalid.length) add(field.key, `${field.label} deve conter apenas as opções disponíveis`)
        }
        break
      }
      case 'select':
        if (typeof value !== 'string') add(field.key, `${field.label} deve ser texto`)
        else if (field.options?.length && !field.options.includes(value)) {
          add(field.key, `${field.label} deve ser uma das opções disponíveis`)
        }
        break
      default:
        if (typeof value !== 'string') add(field.key, `${field.label} deve ser texto`)
    }
  }

  return errors
}
