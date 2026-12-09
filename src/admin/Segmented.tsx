import type { CSSProperties } from 'react'

export type SegTone = 'ok' | 'bad' | 'warn'

export type SegOption<T extends string> = {
  value: T
  label: string
  /** the colour the highlight takes when this option is chosen; none = a plain white highlight */
  tone?: SegTone
  disabled?: boolean
}

type Props<T extends string> = {
  options: SegOption<T>[]
  value: T
  onChange: (v: T) => void
  /** accessible name of the group */
  label: string
  /** no top margin, for use inside a form row */
  flush?: boolean
}

/**
 * a choose-one switch. One highlight slides to the chosen option and takes its colour,
 * and every option gets the same width however many there are.
 */
export function Segmented<T extends string>({ options, value, onChange, label, flush = false }: Props<T>) {
  const index = options.findIndex((o) => o.value === value)
  const tone = options[index]?.tone
  return (
    <div
      className={`adm-seg${flush ? ' flat' : ''}`}
      role="radiogroup"
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`, '--n': options.length, '--i': Math.max(index, 0) } as CSSProperties}
    >
      <span className="adm-seg-thumb" data-tone={tone} data-hidden={index < 0 || undefined} aria-hidden="true" />
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          role="radio"
          aria-checked={o.value === value}
          disabled={o.disabled}
          className={`adm-seg-btn${o.value === value ? ' on' : ''}`}
          data-tone={o.tone}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
