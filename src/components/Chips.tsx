import { useId, useRef } from 'react'

type Props = {
  label: string
  value: string
  options: string[]
  onChange: (v: string) => void
  error?: string
  /** chips that stay one size and share the row evenly (shirt sizes, year of study) */
  compact?: boolean
}

/** a short list as buttons: one tap to pick, everything visible at once. Arrow keys move the pick like a native radio group. */
export function Chips({ label, value, options, onChange, error, compact }: Props) {
  const id = useId()
  const row = useRef<HTMLDivElement>(null)

  const move = (from: number, step: number) => {
    const next = (from + step + options.length) % options.length
    onChange(options[next])
    row.current?.querySelectorAll<HTMLButtonElement>('button')[next]?.focus()
  }

  return (
    <div className={`opts-field wide ${error ? 'bad' : ''}`}>
      <span id={id} className="opts-label">
        {label}
      </span>
      <div ref={row} className={`opts ${compact ? 'compact' : ''}`} role="radiogroup" aria-labelledby={id} aria-invalid={!!error}>
        {options.map((o, i) => {
          const on = o === value
          return (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={on}
              // only the picked chip (or the first, when nothing is picked) is a tab stop: arrows do the rest
              tabIndex={on || (!value && i === 0) ? 0 : -1}
              className={`opt ${on ? 'on' : ''}`}
              onClick={() => onChange(o)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                  e.preventDefault()
                  move(i, 1)
                } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                  e.preventDefault()
                  move(i, -1)
                }
              }}
            >
              {o}
            </button>
          )
        })}
      </div>
      {error && <small className="field-err">{error}</small>}
    </div>
  )
}
