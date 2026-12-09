import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { thaiDate } from '../data'
import { CalendarPanel } from './CalendarPanel'
import { useAnchoredPopup } from './useAnchoredPopup'

type Props = {
  label: string
  /** yyyy-mm-dd, or '' */
  value: string
  onChange: (iso: string) => void
  /** yyyy-mm-dd bounds, inclusive */
  min?: string
  max?: string
  /** the year the calendar opens on when nothing is picked (e.g. a birth year) */
  startYear?: number
  error?: string
  wide?: boolean
}

/** our own calendar, so the date field looks like the rest of the site (the browser's cannot be styled) */
export function DatePicker({ label, value, onChange, min, max, startYear, error, wide }: Props) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const dialogId = useId()
  const reduce = useReducedMotion()
  // drawn on the page, not inside the card, so the card's edge never cuts the calendar
  const place = useAnchoredPopup(open, box, 380, 300)
  const inside = (t: Node | null) => !!t && (!!box.current?.contains(t) || !!popRef.current?.contains(t))

  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent) => {
      if (!inside(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', away)
    window.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', away)
      window.removeEventListener('keydown', esc)
    }
  }, [open])

  return (
    <div
      ref={box}
      onBlur={(e) => {
        if (!inside(e.relatedTarget as Node | null)) setOpen(false)
      }}
      className={`field combo dp float ${open ? 'open' : ''} ${value ? 'filled' : ''} ${wide ? 'wide' : ''} ${error ? 'bad' : ''} pick`}>
      <input
        readOnly
        placeholder=" "
        value={thaiDate(value)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={dialogId}
        aria-invalid={!!error}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
            e.preventDefault()
            setOpen(true)
          }
        }}
      />
      <span className="field-label">{label}</span>
      <span className="field-line" />
      <svg className="combo-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
        <path d="M3.5 10h17M8 3v4M16 3v4" />
      </svg>

      {createPortal(
        <AnimatePresence>
          {open && place && (
            <motion.div
              key="pop"
              ref={popRef}
              className="dp-pop"
              id={dialogId}
              role="dialog"
              aria-label={`เลือก${label}`}
              style={place.style}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: place.up ? 6 : -6, scale: 0.97 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <CalendarPanel
                value={value}
                min={min}
                max={max}
                startYear={startYear}
                onPick={(s) => {
                  onChange(s)
                  setOpen(false)
                }}
                onClear={() => {
                  onChange('')
                  setOpen(false)
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
      {error && <small className="field-err">{error}</small>}
    </div>
  )
}
