import type { ChatMessage } from '@scrollforge/shared'
import { useEffect, useRef, useState } from 'react'
import { IconD20 } from '../Icons'

const DICE = [4, 6, 8, 10, 12, 20, 100] as const

/**
 * RF-T07: bandeja de dados. C16: o sorteio é do servidor; o resultado explode no centro
 * quando a minha rolagem volta no `chat:receive` (só quem rolou vê).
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
      <div className="board-tray board-glass" role="group" aria-label="Rolar dados">
        <span className="board-tray-label">
          <IconD20 />
          <span>Rolar</span>
        </span>
        <div className="board-tray-dice">
          {DICE.map((sides) => (
            <button
              key={sides}
              type="button"
              className={`board-die${rolling === sides ? ' board-die--rolling' : ''}`}
              onClick={() => {
                onRoll(`1d${sides}`)
                setRolling(sides)
              }}
              title={connected ? `Rolar 1d${sides}` : 'Sem conexão com a mesa'}
              disabled={!connected}
            >
              <small>d</small>
              {sides}
            </button>
          ))}
        </div>
      </div>

      {overlay && (
        <div className="board-roll" key={overlay.id} role="status">
          <span className="board-roll-notation board-glass">{overlay.notation}</span>
          <span className="board-roll-total">{overlay.total}</span>
        </div>
      )}
    </>
  )
}
