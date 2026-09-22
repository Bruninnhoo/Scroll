import type { AttributeDefinition } from './schemas.js'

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
