import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { IcChevronDown } from './icons'

export type DropdownOption = {
  value: string
  label: string
  /** small grey text under the label */
  hint?: string
  /** how many it holds, at the right edge */
  count?: number
  /** a status colour shown as a dot: matches the queue's station colours */
  tone?: 'idle' | 'warn' | 'ok' | 'bad'
  /** dimmed, for things that are switched off */
  muted?: boolean
}

type Props = {
  options: DropdownOption[]
  value: string
  onChange: (value: string) => void
  /** accessible name of the control (screen readers only) */
  label: string
  /** leading icon on the trigger */
  icon?: ReactNode
  /** pill = toolbar filter, compact = inline status picker */
  size?: 'pill' | 'compact'
  className?: string
  /** the tallest the list may get before it scrolls */
  maxHeight?: number
  /** the narrowest the list may be, when its choices are longer than the control */
  listWidth?: number
}

const GAP = 8
const MAX_H = 320

export function Dropdown({ options, value, onChange, label, icon, size = 'pill', className = '', maxHeight = MAX_H, listWidth = 220 }: Props) {
  const reduce = useReducedMotion()
  const uid = useId()
  const btnRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; width: number; maxH: number } | null>(
    null,
  )

  const selectedIdx = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )
  const selected = options[selectedIdx]

  const place = useCallback(() => {
    const btn = btnRef.current
    if (!btn) return
    const r = btn.getBoundingClientRect()
    const below = window.innerHeight - r.bottom - GAP - 12
    const above = r.top - GAP - 12
    const flip = below < Math.min(maxHeight, options.length * 52 + 16) && above > below
    const maxH = Math.max(160, Math.min(maxHeight, flip ? above : below))
    const width = Math.max(r.width, listWidth)
    const left = Math.max(12, Math.min(r.left, window.innerWidth - width - 12))
    setPos(
      flip ? { left, bottom: window.innerHeight - r.top + GAP, width, maxH } : { left, top: r.bottom + GAP, width, maxH },
    )
  }, [options.length, maxHeight, listWidth])

  useLayoutEffect(() => {
    if (open) place()
  }, [open, place])

  // the list is fixed to the page; follow the trigger on resize, close when the page scrolls away
  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (e.type === 'scroll' && listRef.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (btnRef.current?.contains(t) || listRef.current?.contains(t)) return
      setOpen(false)
    }
    window.addEventListener('resize', place)
    window.addEventListener('scroll', close, true)
    document.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', close, true)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open, place])

  // focus moves into the list while it is open, and back to the trigger when it closes
  useEffect(() => {
    if (open) listRef.current?.focus({ preventScroll: true })
  }, [open, pos])

  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const show = () => {
    setActive(selectedIdx)
    setOpen(true)
  }

  const close = (restore = true) => {
    setOpen(false)
    if (restore) btnRef.current?.focus({ preventScroll: true })
  }

  const pick = (i: number) => {
    const o = options[i]
    if (o && o.value !== value) onChange(o.value)
    close()
  }

  const onTriggerKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      show()
    }
  }

  const onListKey = (e: React.KeyboardEvent) => {
    const last = options.length - 1
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setActive((i) => Math.min(last, i + 1))
        break
      case 'ArrowUp':
        e.preventDefault()
        setActive((i) => Math.max(0, i - 1))
        break
      case 'Home':
        e.preventDefault()
        setActive(0)
        break
      case 'End':
        e.preventDefault()
        setActive(last)
        break
      case 'Enter':
      case ' ':
        e.preventDefault()
        pick(active)
        break
      case 'Escape':
        e.preventDefault()
        e.stopPropagation()
        close()
        break
      case 'Tab':
        close(false)
        break
      default: {
        // type the first letter to jump
        if (e.key.length === 1) {
          const k = e.key.toLowerCase()
          const n = options.findIndex((o, i) => i > active && o.label.toLowerCase().startsWith(k))
          const m = n >= 0 ? n : options.findIndex((o) => o.label.toLowerCase().startsWith(k))
          if (m >= 0) setActive(m)
        }
      }
    }
  }

  const host = btnRef.current?.closest<HTMLElement>('.adm') ?? document.body

  return (
    <div className={`adm-dd ${size} ${className}`}>
      <button
        ref={btnRef}
        type="button"
        className={`adm-dd-btn${open ? ' open' : ''}`}
        data-tone={selected?.tone}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${uid}-list` : undefined}
        aria-label={`${label}: ${selected?.label ?? ''}`}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={onTriggerKey}
      >
        {icon ? <span className="adm-dd-ico">{icon}</span> : selected?.tone ? <i className="adm-dd-dot" /> : null}
        <span className="adm-dd-val">{selected?.label}</span>
        <IcChevronDown className="adm-dd-chev" width={16} height={16} />
      </button>

      {createPortal(
        <AnimatePresence>
          {open && pos && (
            <motion.ul
              key="list"
              ref={listRef}
              id={`${uid}-list`}
              role="listbox"
              tabIndex={-1}
              aria-label={label}
              aria-activedescendant={`${uid}-o${active}`}
              className="adm-dd-list"
              style={{ left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width, maxHeight: pos.maxH }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: pos.bottom != null ? 6 : -6, scale: 0.97 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              onKeyDown={onListKey}
            >
              {options.map((o, i) => (
                <li
                  key={o.value}
                  id={`${uid}-o${i}`}
                  data-i={i}
                  data-tone={o.tone}
                  role="option"
                  aria-selected={o.value === value}
                  className={`adm-dd-opt${i === active ? ' active' : ''}${o.value === value ? ' on' : ''}${o.muted ? ' muted' : ''}`}
                  onPointerMove={() => setActive(i)}
                  onClick={() => pick(i)}
                >
                  {o.tone && <i className="adm-dd-dot" />}
                  <span className="adm-dd-txt">
                    <span className="adm-dd-lbl">{o.label}</span>
                    {o.hint && <small>{o.hint}</small>}
                  </span>
                  {o.count !== undefined && <b className={`adm-dd-count${o.count === 0 ? ' none' : ''}`}>{o.count}</b>}
                  <svg className="adm-dd-tick" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="m5 12.5 4.5 4.5L19 7.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>,
        host,
      )}
    </div>
  )
}
