import type { AttributeDefinition } from '@scrollforge/shared'

export const GROUP_LABELS: Record<AttributeDefinition['group'], string> = {
  basic: 'Informações Básicas',
  ability_scores: 'Atributos',
  combat: 'Combate',
}

const show = (v: unknown) => (v === undefined || v === null || v === '' ? '—' : String(v))

/**
 * Leitura de uma ficha dirigida pelas `attributeDefinitions` do sistema (doc 05 §1.3: antes as
 * chaves D&D eram fixas no código). Atributos e combate em caixas; básico em lista rótulo/valor.
 */
export function StatsGrid({
  definitions,
  values,
  skip = [],
}: {
  definitions: AttributeDefinition[]
  values: Record<string, unknown>
  /** chaves já exibidas em outro lugar (ex.: o nome no cabeçalho) */
  skip?: string[]
}) {
  const sorted = [...definitions].sort((a, b) => a.position - b.position).filter((d) => !skip.includes(d.key))

  return (
    <>
      {(Object.keys(GROUP_LABELS) as AttributeDefinition['group'][]).map((group) => {
        const defs = sorted.filter((d) => d.group === group)
        if (!defs.length) return null
        return (
          <div key={group} className="char-detail-section">
            <div className="char-detail-section-title">{GROUP_LABELS[group]}</div>
            {group === 'basic' ? (
              <div className="char-info-grid">
                {defs.map((d) => (
                  <div key={d.key} className="char-info-item">
                    <div className="char-info-label">{d.label}</div>
                    <div className="char-info-value">{show(values[d.key])}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className={`char-stats-grid ${group === 'ability_scores' ? 'six-col' : 'four-col'}`}>
                {defs.map((d) => (
                  <div key={d.key} className="char-stat-box">
                    <div className="char-stat-value">{show(values[d.key])}</div>
                    <div className="char-stat-label">{d.label}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </>
  )
}
