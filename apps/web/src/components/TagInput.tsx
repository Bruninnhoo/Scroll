import { useState } from 'react'

/** Tags em minúsculas, sem repetição; Enter ou vírgula adiciona, Backspace no vazio remove a última. */
export function TagInput({
  value,
  onChange,
  placeholder = 'Ex: horror, fantasia, combate...',
}: {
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
            ×
          </button>
        </span>
      ))}
      <input
        className="lib-tag-inner-input"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKey}
        placeholder={value.length === 0 ? placeholder : ''}
      />
    </div>
  )
}
