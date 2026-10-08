import { DiceNotation, type ChatMessage, type ChatSend } from '@scrollforge/shared'
import { useEffect, useRef, useState } from 'react'
import type { z } from 'zod'
import type { Session } from '../../api/types'

const MIN_WIDTH = 160
const MAX_WIDTH = 420

/** RF-T11 (participantes, Mestre marcado) + RF-T07 (chat). `/r 2d6+1` no chat também rola. */
export function BoardSidebar({
  attendees,
  messages,
  connected,
  onSend,
}: {
  attendees: Session['attendees']
  messages: ChatMessage[]
  connected: boolean
  onSend: (payload: z.infer<typeof ChatSend>) => void
}) {
  const [width, setWidth] = useState(220)
  const [input, setInput] = useState('')
  const [invalid, setInvalid] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), [messages])

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startWidth = width
    const onMove = (ev: MouseEvent) =>
      setWidth(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth + ev.clientX - startX)))
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const send = () => {
    const text = input.trim()
    if (!text || !connected) return
    const roll = /^\/r\s+(\S+)$/i.exec(text)
    if (roll) {
      // C16: o servidor sorteia; aqui só validamos a notação para não mandar lixo.
      const notation = DiceNotation.safeParse(roll[1]?.toLowerCase())
      if (!notation.success) return setInvalid(true)
      onSend({ type: 'roll', notation: notation.data })
    } else {
      onSend({ type: 'message', text: text.slice(0, 2000) })
    }
    setInput('')
  }

  return (
    <div className="board-sidebar-left" style={{ width }}>
      <div className="board-sidebar-resize-handle" onMouseDown={startResize} />
      <div className="board-panel-title">Participantes</div>
      {attendees.length === 0 ? (
        <p className="board-panel-empty">Nenhum participante</p>
      ) : (
        <ul className="board-attendees-list">
          {attendees.map((a) => (
            <li key={a.id} className={`board-attendee-item${a.isGm ? ' board-attendee-gm' : ''}`}>
              {a.avatarUrl ? (
                <img src={a.avatarUrl} alt={a.username} className="board-attendee-avatar" />
              ) : (
                <span className="board-attendee-avatar board-attendee-initials">
                  {a.username[0]?.toUpperCase() ?? '?'}
                </span>
              )}
              <span className="board-attendee-name">{a.username}</span>
              {a.isGm && <span className="board-attendee-gm-tag">Mestre</span>}
            </li>
          ))}
        </ul>
      )}

      <div className="board-chat-panel">
        <div className="board-chat-header">
          <span className="board-chat-header-icon">✦</span>
          Chat
          {!connected && <span className="board-chat-offline-badge">offline</span>}
        </div>
        <div className="board-chat-messages">
          {messages.map((msg) => (
            <div key={msg.id} className={`board-chat-msg board-chat-msg--${msg.type}`}>
              <span className="board-chat-author">{msg.username}</span>
              {msg.type === 'roll' ? (
                <span className="board-chat-roll">
                  <span className="board-chat-roll-icon">🎲</span>
                  {' rolou '}
                  <strong className="board-chat-roll-notation">{msg.notation}</strong>
                  {msg.rolls && msg.rolls.length > 1 && (
                    <span className="board-chat-roll-breakdown"> [{msg.rolls.join(', ')}]</span>
                  )}
                  {' → '}
                  <span className="board-chat-roll-total">{msg.total}</span>
                </span>
              ) : (
                <span className="board-chat-text">{msg.text}</span>
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>
        <div className="board-chat-input-row">
          <input
            className="board-chat-input"
            placeholder={invalid ? 'Notação inválida (ex.: /r 2d6+1)' : 'Mensagem ou /r 1d20...'}
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              setInvalid(false)
            }}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            disabled={!connected}
            aria-invalid={invalid}
            title={invalid ? 'Notação inválida: 1–99 dados, d4/6/8/10/12/20/100, modificador ±' : undefined}
          />
          <button className="board-chat-send" onClick={send} disabled={!connected}>
            ↵
          </button>
        </div>
      </div>
    </div>
  )
}
