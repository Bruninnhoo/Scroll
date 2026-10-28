import { DiceNotation, type ChatMessage, type ChatSend } from '@scrollforge/shared'
import { useEffect, useRef, useState } from 'react'
import type { z } from 'zod'
import type { Session } from '../../api/types'
import { IconArrowRight, IconChat, IconD20 } from '../Icons'
import { DrawerHead } from './DrawerHead'

const BUBBLE_MS = 8000
const BUBBLE_MAX = 3
const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

function Message({ msg }: { msg: ChatMessage }) {
  return (
    <div className={`board-msg board-msg--${msg.type}`}>
      <span className="board-msg-author">{msg.username}</span>
      {msg.type === 'roll' ? (
        <span className="board-msg-body">
          <span>rolou</span>
          <span className="board-msg-notation">{msg.notation}</span>
          {msg.rolls && msg.rolls.length > 1 && <span className="board-msg-breakdown">[{msg.rolls.join(', ')}]</span>}
          <span className="board-msg-total">
            <IconD20 />
            {msg.total}
          </span>
        </span>
      ) : (
        <span className="board-msg-body">{msg.text}</span>
      )}
      <span className="board-msg-time">{timeFmt.format(new Date(msg.timestamp))}</span>
    </div>
  )
}

/** RF-T11 (participantes, Mestre marcado) + RF-T07 (chat). `/r 2d6+1` no chat também rola. */
export function ChatPanel({
  attendees,
  messages,
  connected,
  onSend,
  onClose,
}: {
  attendees: Session['attendees']
  messages: ChatMessage[]
  connected: boolean
  onSend: (payload: z.infer<typeof ChatSend>) => void
  onClose: () => void
}) {
  const [input, setInput] = useState('')
  const [invalid, setInvalid] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => endRef.current?.scrollIntoView({ block: 'end' }), [messages])
  useEffect(() => inputRef.current?.focus(), [])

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
    <>
      <DrawerHead icon={<IconChat />} title="Chat da mesa" count={`${attendees.length} na mesa`} onClose={onClose} />
      <div className="board-drawer-body">
        {attendees.length > 0 && (
          <div className="board-crew-list" aria-label="Participantes">
            {attendees.map((a) => (
              <span key={a.id} className={`board-crew-chip${a.isGm ? ' board-crew-chip--gm' : ''}`}>
                {a.avatarUrl ? (
                  <img src={a.avatarUrl} alt="" className="board-crew-avatar" />
                ) : (
                  <span className="board-crew-avatar">{a.username[0]?.toUpperCase() ?? '?'}</span>
                )}
                {a.username}
                {a.isGm && ' · Mestre'}
              </span>
            ))}
          </div>
        )}
        {messages.length === 0 ? (
          <p className="board-drawer-empty">
            <strong>Ninguém falou ainda</strong>
            Mensagens e rolagens da mesa aparecem aqui.
          </p>
        ) : (
          <div className="board-chat-log">
            {messages.map((msg) => (
              <Message key={msg.id} msg={msg} />
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>
      <div className="board-drawer-foot">
        <div className="board-field-row">
          <input
            ref={inputRef}
            className="board-field"
            placeholder={connected ? 'Mensagem ou /r 1d20' : 'Sem conexão com a mesa'}
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              setInvalid(false)
            }}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            disabled={!connected}
            aria-invalid={invalid}
            aria-label="Mensagem"
          />
          <button className="board-send" onClick={send} disabled={!connected || !input.trim()} title="Enviar" aria-label="Enviar">
            <IconArrowRight />
          </button>
        </div>
        <p className="board-chat-hint" role={invalid ? 'alert' : undefined}>
          {invalid ? (
            <>
              Notação inválida. Use <code>/r 2d6+1</code>: 1–99 dados, d4 a d100, modificador opcional.
            </>
          ) : (
            <>
              <code>/r 2d6+1</code> rola para a mesa inteira.
            </>
          )}
        </p>
      </div>
    </>
  )
}

/** Últimas mensagens como bolhas transitórias sobre o mapa, enquanto a gaveta do chat está fechada. */
export function ChatBubbles({ messages }: { messages: ChatMessage[] }) {
  // Tudo que já existia ao montar não vira bolha; só o que chega depois.
  const [cutoff, setCutoff] = useState(() => messages.length)

  useEffect(() => {
    if (messages.length <= cutoff) return
    const timer = setTimeout(() => setCutoff(messages.length), BUBBLE_MS)
    return () => clearTimeout(timer)
  }, [messages.length, cutoff])

  const visible = messages.slice(Math.max(cutoff, messages.length - BUBBLE_MAX))
  if (visible.length === 0) return null

  return (
    <div className="board-bubbles" aria-live="polite">
      {visible.map((msg) => (
        <div key={msg.id} className="board-bubble board-glass">
          <Message msg={msg} />
        </div>
      ))}
    </div>
  )
}
