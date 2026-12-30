import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CalendarPanel } from '../components/CalendarPanel'
import { useAnchoredPopup } from '../components/useAnchoredPopup'
import { thaiDate } from '../data'

/*
 * HR-side pickers. The browser's own date, time and suggestion popups cannot be styled, so each is drawn here,
 * in the same light look as the admin Dropdown. Every popup sits on the page (not inside the drawer), so nothing clips it.
 */

const pad = (n: number) => String(n).padStart(2, '0')
const localIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

const IcCal = () => (
  <svg className="adm-pick-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </svg>
)

const IcClock = () => (
  <svg className="adm-pick-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
)

type PopProps = {
  open: boolean
  anchor: RefObject<HTMLElement | null>
  onClose: () => void
  want: number
  minWidth?: number
  cap?: number
  className?: string
  label: string
  children: ReactNode
}

/** the shared popup: portal into the admin root, flip/follow the field, close on outside click, Escape or Tab away */
function Pop({ open, anchor, onClose, want, minWidth = 0, cap = Infinity, className = '', label, children }: PopProps) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })
  const place = useAnchoredPopup(open, anchor, want, minWidth, cap)

  useEffect(() => {
    if (!open) return
    const inside = (t: EventTarget | null) => t instanceof Node && (!!anchor.current?.contains(t) || !!ref.current?.contains(t))
    const away = (e: Event) => {
      if (!inside(e.target)) closeRef.current()
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation() // a drawer behind must not close on the same press
      closeRef.current()
    }
    document.addEventListener('mousedown', away)
    document.addEventListener('focusin', away)
    window.addEventListener('keydown', esc, true)
    return () => {
      document.removeEventListener('mousedown', away)
      document.removeEventListener('focusin', away)
      window.removeEventListener('keydown', esc, true)
    }
  }, [open, anchor])

  const host = anchor.current?.closest<HTMLElement>('.adm') ?? document.body

  return createPortal(
    <AnimatePresence>
      {open && place && (
        <motion.div
          key="pop"
          ref={ref}
          className={`adm-pop ${className}`}
          role="dialog"
          aria-label={label}
          style={place.style}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: place.up ? 6 : -6, scale: 0.97 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    host,
  )
}

type Common = { label: string; placeholder?: string }

/** a date: shows 23 ธ.ค. 2569, opens our calendar. Value is yyyy-mm-dd. */
export function AdmDate({
  value,
  onChange,
  label,
  placeholder = 'เลือกวันที่',
  min,
  max,
  clearable = false,
}: Common & { value: string; onChange: (iso: string) => void; min?: string; max?: string; clearable?: boolean }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  return (
    <div ref={box} className="adm-pickbox">
      <button
        type="button"
        className={`adm-pick${open ? ' open' : ''}${value ? '' : ' empty'}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${thaiDate(value) || 'ยังไม่เลือก'}`}
        onClick={() => setOpen((o) => !o)}
      >
        <span>{thaiDate(value) || placeholder}</span>
        <IcCal />
      </button>
      <Pop open={open} anchor={box} onClose={close} want={380} minWidth={300} className="cal" label={`เลือก${label}`}>
        <CalendarPanel
          value={value}
          min={min}
          max={max}
          onPick={(s) => {
            onChange(s)
            setOpen(false)
          }}
          onClear={
            clearable
              ? () => {
                  onChange('')
                  setOpen(false)
                }
              : undefined
          }
        />
      </Pop>
    </div>
  )
}

const HOURS = Array.from({ length: 24 }, (_, i) => pad(i))

/** a scrolling column that opens with the chosen row in the middle */
function Column({ items, value, onPick, label }: { items: string[]; value: string; onPick: (v: string) => void; label: string }) {
  const col = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const c = col.current
    const on = c?.querySelector<HTMLElement>('.on')
    if (c && on) c.scrollTop = on.offsetTop - c.clientHeight / 2 + on.offsetHeight / 2
  }, [])
  return (
    <div ref={col} className="adm-tcol" role="listbox" aria-label={label}>
      {items.map((v) => (
        <button key={v} type="button" role="option" aria-selected={v === value} className={`adm-tcell${v === value ? ' on' : ''}`} onClick={() => onPick(v)}>
          {v}
        </button>
      ))}
    </div>
  )
}

/** a time of day: hour and minute columns, no browser clock. Value is HH:MM. */
export function AdmTime({ value, onChange, label, placeholder = 'เลือกเวลา' }: Common & { value: string; onChange: (hhmm: string) => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const m = /^(\d{2}):(\d{2})$/.exec(value)
  const hh = m?.[1] ?? ''
  const mm = m?.[2] ?? ''
  // every 5 minutes; a time that was already set off-grid (09:07) stays selectable
  const minutes = useMemo(() => {
    const base = Array.from({ length: 12 }, (_, i) => pad(i * 5))
    return mm && !base.includes(mm) ? [...base, mm].sort() : base
  }, [mm])

  return (
    <div ref={box} className="adm-pickbox">
      <button
        type="button"
        className={`adm-pick${open ? ' open' : ''}${value ? '' : ' empty'}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${value || 'ยังไม่เลือก'}`}
        onClick={() => setOpen((o) => !o)}
      >
        <span>{value ? `${value} น.` : placeholder}</span>
        <IcClock />
      </button>
      <Pop open={open} anchor={box} onClose={close} want={290} minWidth={190} className="time" label={`เลือก${label}`}>
        <div className="adm-tcols">
          <div className="adm-tcolwrap">
            <span className="adm-thead">ชั่วโมง</span>
            <Column items={HOURS} value={hh} label="ชั่วโมง" onPick={(h) => onChange(`${h}:${mm || '00'}`)} />
          </div>
          <div className="adm-tcolwrap">
            <span className="adm-thead">นาที</span>
            <Column
              items={minutes}
              value={mm}
              label="นาที"
              onPick={(x) => {
                onChange(`${hh || '09'}:${x}`)
                setOpen(false)
              }}
            />
          </div>
        </div>
      </Pop>
    </div>
  )
}

/** a date and a time side by side. Value is yyyy-mm-ddTHH:mm, or '' for "not set". */
export function AdmDateTime({ value, onChange, label, min }: { value: string; onChange: (v: string) => void; label: string; min?: string }) {
  const date = value.slice(0, 10)
  const time = value.slice(11, 16)
  return (
    <div className="adm-two">
      <AdmDate
        label={`วันที่${label}`}
        value={date}
        min={min}
        clearable
        onChange={(s) => onChange(s ? `${s}T${time || '09:00'}` : '')}
      />
      <AdmTime label={`เวลา${label}`} value={time} onChange={(t) => onChange(`${date || localIso(new Date())}T${t}`)} />
    </div>
  )
}

/** a text box that suggests as you type but keeps any text (e.g. a region that is not on the list) */
export function AdmSuggest({
  value,
  onChange,
  options,
  placeholder,
  inputRef,
  label,
}: {
  value: string
  onChange: (v: string) => void
  options: string[]
  label: string
  placeholder?: string
  inputRef?: RefObject<HTMLInputElement | null>
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  // opened by a click it lists everything, so a choice can be changed without clearing the box; typing narrows it
  const [typed, setTyped] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])

  const q = typed ? value.trim().toLowerCase() : ''
  const shown = useMemo(() => (q ? options.filter((o) => o.toLowerCase().includes(q)) : options), [options, q])
  // nothing to suggest, or the typed text already is the one match
  const has = shown.length > 0 && !(typed && shown.length === 1 && shown[0] === value)

  useEffect(() => {
    if (open && active >= 0) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const pick = (v: string) => {
    onChange(v)
    setActive(-1)
    setOpen(false)
  }

  return (
    <div ref={box} className="adm-pickbox">
      <input
        ref={inputRef}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-label={label}
        aria-expanded={open && has}
        aria-autocomplete="list"
        onChange={(e) => {
          onChange(e.target.value)
          setTyped(true)
          setActive(-1)
          setOpen(true)
        }}
        onClick={() => {
          if (!open) setTyped(false)
          setOpen(true)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            if (!open) setTyped(false)
            setOpen(true)
            setActive((i) => Math.min(i + 1, shown.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((i) => Math.max(i - 1, 0))
          } else if (e.key === 'Enter' && open && active >= 0 && shown[active]) {
            e.preventDefault()
            pick(shown[active])
          }
        }}
      />
      <Pop open={open && has} anchor={box} onClose={close} want={Math.min(264, shown.length * 48 + 14)} cap={264} className="list" label="ตัวเลือก">
        <div ref={listRef} className="adm-sug" role="listbox">
          {shown.map((o, i) => (
            <div
              key={o}
              role="option"
              aria-selected={o === value}
              className={`adm-dd-opt${i === active ? ' active' : ''}${o === value ? ' on' : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onPointerMove={() => setActive(i)}
              onClick={() => pick(o)}
            >
              <span className="adm-dd-txt">
                <span className="adm-dd-lbl">{o}</span>
              </span>
              <svg className="adm-dd-tick" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          ))}
        </div>
      </Pop>
    </div>
  )
}
