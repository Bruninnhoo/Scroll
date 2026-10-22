import { useEffect, useRef, useState } from 'react'
import { IconD20 } from '../Icons'
import { rollDie } from './DiceRoller'

export type PoolResult = { dice: number[]; dropped: number; total: number; used: boolean }

type Method = { id: string; label: string; count: number; dropLowest: boolean }

export const METHODS: [Method, ...Method[]] = [
  { id: '4d6', label: '4d6 − menor', count: 4, dropLowest: true },
  { id: '3d6', label: '3d6', count: 3, dropLowest: false },
]

export function rollOne(method: Method): PoolResult {
  const dice = Array.from({ length: method.count }, () => rollDie(6))
  const dropped = method.dropLowest ? dice.indexOf(Math.min(...dice)) : -1
  return { dice, dropped, total: dice.reduce((sum, d, i) => (i === dropped ? sum : sum + d), 0), used: false }
}

/**
 * Bandeja de atributos: rola `size` resultados de uma vez e deixa o jogador escolher onde cada
 * um entra. Nada é atribuído sozinho; o formulário chama `consume(i)` ao aplicar num tile.
 */
export function useAbilityPool(size: number) {
  const [methodId, setMethodId] = useState(METHODS[0].id)
  const [pool, setPool] = useState<PoolResult[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [rolling, setRolling] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval>>()

  useEffect(() => () => clearInterval(intervalRef.current), [])

  const method = METHODS.find((m) => m.id === methodId) ?? METHODS[0]

  const roll = () => {
    if (rolling) return
    setRolling(true)
    setSelected(null)
    // Embaralha 14 vezes; o último sorteio é o que vale (mesmo ritmo do DiceRoller).
    let tick = 0
    intervalRef.current = setInterval(() => {
      setPool(Array.from({ length: size }, () => rollOne(method)))
      if (++tick >= 14) {
        clearInterval(intervalRef.current)
        setRolling(false)
      }
    }, 65)
  }

  const consume = (i: number) => {
    setPool((p) => p.map((r, j) => (j === i ? { ...r, used: true } : r)))
    setSelected(null)
  }

  const current = selected != null ? pool[selected] : null

  return { methodId, setMethodId, pool, selected, setSelected, rolling, roll, consume, current }
}

export function AbilityTray({ pool: p }: { pool: ReturnType<typeof useAbilityPool> }) {
  const hint = p.current
    ? `Escolha o atributo que recebe ${p.current.total}.`
    : p.pool.length
      ? 'Clique num resultado e depois no atributo.'
      : 'Seis resultados de uma vez; você decide onde cada um entra.'

  return (
    <div className="sheet-tray" role="group" aria-label="Rolar atributos">
      <div className="sheet-tray-head">
        <span className="sheet-tray-title">
          <IconD20 /> Rolar atributos
        </span>
        <div className="tabs sheet-tray-tabs" role="tablist" aria-label="Método de rolagem">
          {METHODS.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              className="tab"
              aria-selected={p.methodId === m.id}
              onClick={() => p.setMethodId(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={p.roll} disabled={p.rolling}>
          {p.rolling ? 'Rolando…' : p.pool.length ? 'Rolar de novo' : 'Rolar'}
        </button>
      </div>
      <div className="sheet-tray-row">
        {p.pool.length > 0 && (
          <div className="sheet-tray-chips">
            {p.pool.map((r, i) => (
              <button
                key={i}
                type="button"
                className={`pool-chip${p.selected === i ? ' is-selected' : ''}${r.used ? ' is-used' : ''}${p.rolling ? ' is-rolling' : ''}`}
                disabled={r.used || p.rolling}
                aria-pressed={p.selected === i}
                aria-label={`Resultado ${r.total}${r.used ? ', já usado' : ''}`}
                onClick={() => p.setSelected(p.selected === i ? null : i)}
              >
                <span className="pool-chip-total">{r.total}</span>
                {r.used ? (
                  <span className="pool-chip-used">usado</span>
                ) : (
                  <span className="pool-chip-dice" aria-hidden="true">
                    {r.dice.map((d, j) => (
                      <span key={j} className={j === r.dropped ? 'is-dropped' : ''}>
                        {d}
                      </span>
                    ))}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
        <p className="sheet-tray-hint" aria-live="polite">
          {hint}
        </p>
      </div>
    </div>
  )
}
