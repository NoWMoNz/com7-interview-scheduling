import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useAnchoredPopup } from './useAnchoredPopup'

type Props = {
  label: string
  value: string
  options: string[]
  onChange: (v: string) => void
  disabled?: boolean
  error?: string
  wide?: boolean
  /** false = a plain pick list: the box does not take typing */
  searchable?: boolean
  /** true = a text box with suggestions: any text is kept, the list only offers matches (e.g. a university not on the list) */
  free?: boolean
}

/** a typeable list: filters as you type, arrows + Enter pick, Escape closes; only a listed value is accepted (unless `free`) */
export function SearchableSelect({ label, value, options, onChange, disabled, error, wide, searchable = true, free = false }: Props) {
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const listId = useId()
  const startAt = (v: string) => Math.max(0, options.indexOf(v))

  const q = (free ? value : searchable ? query : '').trim()
  const shown = useMemo(() => {
    const needle = q.toLowerCase()
    return needle ? options.filter((o) => o.toLowerCase().includes(needle)) : options
  }, [options, q])
  // a suggest box offers nothing when there is nothing to suggest, or the text already is the one match
  const hasList = !free || (shown.length > 0 && !(shown.length === 1 && shown[0] === value))

  /** the typed part of a suggestion in bold, so it is clear why it is offered */
  const mark = (o: string) => {
    if (!free || !q) return o
    const at = o.toLowerCase().indexOf(q.toLowerCase())
    if (at < 0) return o
    return (
      <>
        {o.slice(0, at)}
        <b>{o.slice(at, at + q.length)}</b>
        {o.slice(at + q.length)}
      </>
    )
  }

  // the list is drawn on the page, so a card's edge never cuts it; it flips up when the field is near the bottom
  const place = useAnchoredPopup(open, box, Math.min(264, shown.length * 46 + 16), 0, 264)

  const inside = (t: Node | null) => !!t && (!!box.current?.contains(t) || !!listRef.current?.contains(t))

  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent) => {
      if (!inside(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', away)
    return () => document.removeEventListener('mousedown', away)
  }, [open])

  // keep the highlighted row in view while arrowing through a long list
  useEffect(() => {
    if (!open) return
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active, place])

  const pick = (v: string) => {
    onChange(v)
    setQuery('')
    setOpen(false)
  }

  const text = free ? value : open && searchable ? query : value

  return (
    <div
      ref={box}
      onBlur={(e) => {
        // Tab away closes the list, so it never hangs over the next field
        if (!inside(e.relatedTarget as Node | null)) setOpen(false)
      }}
      className={`field combo float ${free ? 'free' : ''} ${open ? 'open' : ''} ${value ? 'filled' : ''} ${wide ? 'wide' : ''} ${error ? 'bad' : ''} ${searchable ? '' : 'pick'}`}>
      <input
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={!!error}
        autoComplete="off"
        placeholder=" "
        disabled={disabled}
        value={text}
        readOnly={!searchable}
        onClick={() => !disabled && setOpen(true)}
        onFocus={() => {
          setQuery('')
          // a suggest box waits for typing; nothing is highlighted, so Enter keeps what was typed
          if (free) return setActive(-1)
          setActive(startAt(value))
          setOpen(true)
        }}
        onChange={(e) => {
          if (free) {
            onChange(e.target.value)
            setActive(-1)
          } else {
            setQuery(e.target.value)
            setActive(0)
          }
          setOpen(true)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setOpen(true)
            setActive((i) => Math.min(i + 1, shown.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((i) => Math.max(i - 1, 0))
          } else if (e.key === 'Enter' && open && hasList) {
            if (free && active < 0) return setOpen(false)
            e.preventDefault()
            if (shown[active]) pick(shown[active])
          } else if (e.key === 'Escape') {
            setOpen(false)
          }
        }}
      />
      <span className="field-label">{label}</span>
      <span className="field-line" />
      <svg className="combo-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m6 9 6 6 6-6" />
      </svg>
      {createPortal(
        <AnimatePresence>
          {open && place && hasList && (
            // tabIndex -1: Chrome makes a scrollable box a Tab stop; the input already drives the list
            <motion.ul
              key="list"
              ref={listRef}
              className="combo-list"
              id={listId}
              role="listbox"
              tabIndex={-1}
              style={place.style}
              onKeyDown={(e) => {
                // focus lands here after a click on the list's scrollbar; keep Escape working
                if (e.key === 'Escape') setOpen(false)
              }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: place.up ? 6 : -6, scale: 0.97 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {shown.length === 0 && <li className="combo-empty">ไม่พบรายการ</li>}
              {shown.map((o, i) => (
                <li
                  key={o}
                  role="option"
                  aria-selected={o === value}
                  className={i === active ? 'on' : ''}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    pick(o)
                  }}
                  onMouseEnter={() => setActive(i)}
                >
                  <span>{mark(o)}</span>
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>,
        document.body,
      )}
      {error && <small className="field-err">{error}</small>}
    </div>
  )
}
