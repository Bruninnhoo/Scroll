import type { ChatMessage } from '@scrollforge/shared'
import { useEffect, useRef, useState } from 'react'

const DICE = [4, 6, 8, 10, 12, 20, 100] as const

/**
 * RF-T07: barra de dados. C16: o sorteio é do servidor — o overlay central mostra o resultado
 * quando a minha rolagem volta no `chat:receive` (só quem rolou vê o overlay).
 */
export function DiceBar({
  connected,
  messages,
  me,
  onRoll,
}: {
  connected: boolean
  messages: ChatMessage[]
  me: string
  onRoll: (notation: string) => void
}) {
  const [rolling, setRolling] = useState<number | null>(null)
  const [overlay, setOverlay] = useState<ChatMessage | null>(null)
  const seenRef = useRef(messages.length)

  useEffect(() => {
    const fresh = messages.slice(seenRef.current)
    seenRef.current = messages.length
    const mine = fresh.filter((m) => m.type === 'roll' && m.userId === me).pop()
    if (mine) setOverlay(mine)
  }, [messages, me])

  useEffect(() => {
    if (!overlay) return
    const timer = setTimeout(() => setOverlay(null), 4000)
    return () => clearTimeout(timer)
  }, [overlay])

  useEffect(() => {
    if (rolling === null) return
    const timer = setTimeout(() => setRolling(null), 400)
    return () => clearTimeout(timer)
  }, [rolling])

  return (
    <>
      <div className="board-dice-bar">
        <div className="board-dice-bar-label">
          <span className="board-dice-bar-label-icon">⚄</span>
          Rolar Dado
        </div>
        <div className="board-dice-bar-buttons">
          {DICE.map((sides) => (
            <button
              key={sides}
              className={`board-dice-btn${rolling === sides ? ' board-dice-btn--rolling' : ''}${!connected ? ' board-dice-btn--disabled' : ''}`}
              onClick={() => {
                onRoll(`1d${sides}`)
                setRolling(sides)
              }}
              title={`Rolar 1d${sides}`}
              disabled={!connected}
            >
              <span className="board-dice-btn-face">{sides}</span>
              <span className="board-dice-btn-label">d{sides}</span>
            </button>
          ))}
        </div>
      </div>

      {overlay && (
        <div className="board-roll-overlay" key={overlay.id}>
          <div className="board-roll-overlay-die">{overlay.notation}</div>
          <div className="board-roll-overlay-result">{overlay.total}</div>
        </div>
      )}
    </>
  )
}
