import { useState } from 'react'
import { IconClose } from './Icons'

/** Tags em minúsculas, sem repetição; Enter ou vírgula adiciona, Backspace no vazio remove a última. */
export function TagInput({
  id,
  value,
  onChange,
  placeholder = 'Ex: horror, fantasia, combate...',
}: {
  /** `id` do input interno, para o `<label htmlFor>` do formulário. */
  id?: string
  value: string[]
  onChange: (tags: string[]) => void
  placeholder?: string
}) {
  const [input, setInput] = useState('')

  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && input.trim()) {
      e.preventDefault()
      const tag = input.trim().toLowerCase()
      if (!value.includes(tag)) onChange([...value, tag])
      setInput('')
    } else if (e.key === 'Backspace' && !input && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <div className="lib-tag-input-wrap">
      {value.map((t) => (
        <span key={t} className="lib-tag lib-tag--removable">
          {t}
          <button
            type="button"
            className="lib-tag-remove"
            aria-label={`Remover ${t}`}
            onClick={() => onChange(value.filter((x) => x !== t))}
          >
            <IconClose />
          </button>
        </span>
      ))}
      <input
        id={id}
        className="lib-tag-inner-input"
        aria-label={id ? undefined : 'Tags'}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKey}
        placeholder={value.length === 0 ? placeholder : ''}
      />
    </div>
  )
}
