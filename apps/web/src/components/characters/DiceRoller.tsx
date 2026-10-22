import { useEffect, useRef, useState } from 'react'
import { IconClose, IconD20 } from '../Icons'
import { Modal } from '../Modal'

const DICE_TYPES = [4, 6, 8, 10, 12, 20, 100]
const PREFS_KEY = 'scrollforge_dice_prefs'

type Config = { sides: number; count: number; dropLowest: boolean }

const PRESETS: (Config & { label: string; hint: string })[] = [
  { label: '4d6 − Menor', count: 4, sides: 6, dropLowest: true, hint: 'Padrão D&D' },
  { label: '3d6', count: 3, sides: 6, dropLowest: false, hint: 'Clássico' },
  { label: '1d20', count: 1, sides: 20, dropLowest: false, hint: '' },
]

const DEFAULT: Config = { sides: 6, count: 1, dropLowest: false }

/** Última configuração usada (preferência só deste navegador). */
function loadPrefs(): Config {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(PREFS_KEY) ?? 'null')
    if (saved && typeof saved === 'object') return { ...DEFAULT, ...(saved as Partial<Config>) }
  } catch {
    // preferência corrompida: volta ao padrão
  }
  return DEFAULT
}

export const rollDie = (sides: number) => Math.floor(Math.random() * sides) + 1

/**
 * Rolador de dados da ficha. Renderize só quando aberto (o pai controla a montagem).
 * Sem `onUse` é avulso; com `onUse` oferece "Usar N" para preencher o atributo.
 */
export function DiceRoller({
  label,
  onUse,
  onClose,
}: {
  label?: string
  onUse?: (total: number) => void
  onClose: () => void
}) {
  const [config, setConfig] = useState(loadPrefs)
  const [results, setResults] = useState<number[]>([])
  const [rolling, setRolling] = useState(false)
  const [settled, setSettled] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval>>()

  useEffect(() => () => clearInterval(intervalRef.current), [])

  const { sides, count, dropLowest } = config

  const change = (patch: Partial<Config>) => {
    setConfig((c) => ({ ...c, ...patch }))
    setResults([])
    setSettled(false)
  }

  const roll = () => {
    if (rolling) return
    clearInterval(intervalRef.current)
    setRolling(true)
    setSettled(false)
    // Animação: 14 sorteios em sequência; o último é o resultado.
    let tick = 0
    intervalRef.current = setInterval(() => {
      setResults(Array.from({ length: count }, () => rollDie(sides)))
      if (++tick >= 14) {
        clearInterval(intervalRef.current)
        setRolling(false)
        setSettled(true)
        try {
          localStorage.setItem(PREFS_KEY, JSON.stringify(config))
        } catch {
          // storage indisponível: só não lembra a preferência
        }
      }
    }, 65)
  }

  // Descarta a primeira ocorrência do menor valor.
  const droppedIdx = dropLowest && results.length > 1 ? results.indexOf(Math.min(...results)) : -1
  const total = results.reduce((sum, r, i) => (i === droppedIdx ? sum : sum + r), 0)

  return (
    <Modal onClose={onClose} className="dice-overlay">
      <div className="dice-modal">
        <div className="dice-header">
          <div className="dice-title">
            <span className="dice-rune">
              <IconD20 />
            </span>
            {label ? `Rolando: ${label}` : 'Lançar Dados'}
          </div>
          <button type="button" className="dice-close-btn" onClick={onClose} aria-label="Fechar">
            <IconClose />
          </button>
        </div>

        <div className="dice-section-label">Predefinições</div>
        <div className="dice-presets">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className={`dice-preset-btn ${sides === p.sides && count === p.count && dropLowest === p.dropLowest ? 'active' : ''}`}
              onClick={() => change({ sides: p.sides, count: p.count, dropLowest: p.dropLowest })}
            >
              <span className="dice-preset-name">{p.label}</span>
              {p.hint && <span className="dice-preset-hint">{p.hint}</span>}
            </button>
          ))}
        </div>

        <div className="dice-section-label">Tipo de Dado</div>
        <div className="dice-type-row">
          {DICE_TYPES.map((d) => (
            <button
              key={d}
              type="button"
              className={`dice-type-btn ${sides === d ? 'active' : ''}`}
              onClick={() => change({ sides: d })}
            >
              d{d}
            </button>
          ))}
        </div>

        <div className="dice-controls-row">
          <div>
            <div className="dice-section-label">Quantidade</div>
            <div className="dice-count-row">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`dice-count-btn ${count === n ? 'active' : ''}`}
                  onClick={() => change({ count: n })}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {count > 1 && (
            <label className="dice-drop-label">
              <input type="checkbox" checked={dropLowest} onChange={(e) => change({ dropLowest: e.target.checked })} />
              <span>Descartar o menor</span>
            </label>
          )}
        </div>

        <button type="button" className={`dice-roll-btn ${rolling ? 'rolling' : ''}`} onClick={roll} disabled={rolling}>
          {rolling ? 'Rolando...' : `Rolar ${count}d${sides}${dropLowest ? ' − menor' : ''}`}
        </button>

        {results.length > 0 && (
          <div className="dice-result-area">
            <div className="dice-faces">
              {results.map((r, i) => (
                <div
                  key={i}
                  className={`die-face ${rolling ? 'die-rolling' : ''} ${i === droppedIdx ? 'die-dropped' : ''} ${settled ? 'die-settled' : ''}`}
                >
                  {r}
                </div>
              ))}
            </div>

            {settled && results.length > 1 && (
              <div className="dice-total-row">
                <span className="dice-total-label">{dropLowest ? 'Total (sem o menor)' : 'Total'}</span>
                <span className="dice-total-value">{total}</span>
              </div>
            )}
          </div>
        )}

        {settled && onUse && (
          <button
            type="button"
            className="btn btn-primary btn-full"
            style={{ marginTop: '0.75rem' }}
            onClick={() => {
              onUse(total)
              onClose()
            }}
          >
            Usar {total}
          </button>
        )}
      </div>
    </Modal>
  )
}
