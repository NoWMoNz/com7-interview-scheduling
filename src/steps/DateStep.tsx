import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Chevron } from '../components/icons'
import { MONTHS_TH, WEEKDAYS_MIN_TH, formatLong, sameDay, today } from '../data'
import { eventLabel, type EventDef } from '../events'
import { bookableDays, dayStatusForEvent, earliestBookable, slotsForEvent, useStore } from '../store'

type Props = {
  event: EventDef
  email?: string
  value: Date | null
  onChange: (d: Date) => void
  onNext: () => void
}

export function DateStep({ event, email, value, onChange, onNext }: Props) {
  useStore() // re-render when seats are taken in another tab
  const days = useMemo(() => bookableDays(event), [event])
  const first = days[0] ?? earliestBookable()
  const last = days[days.length - 1] ?? first
  const initial = value ?? first
  const [view, setView] = useState({ y: initial.getFullYear(), m: initial.getMonth() })
  const [dir, setDir] = useState(1)

  const canPrev = view.y * 12 + view.m > first.getFullYear() * 12 + first.getMonth()
  const canNext = view.y * 12 + view.m < last.getFullYear() * 12 + last.getMonth()

  const go = (delta: number) => {
    setDir(delta)
    const t = view.y * 12 + view.m + delta
    setView({ y: Math.floor(t / 12), m: t % 12 })
  }

  const cells = useMemo(() => {
    const lead = new Date(view.y, view.m, 1).getDay()
    const count = new Date(view.y, view.m + 1, 0).getDate()
    const out: (Date | null)[] = Array(lead).fill(null)
    for (let d = 1; d <= count; d++) out.push(new Date(view.y, view.m, d))
    return out
  }, [view])

  const monthKey = `${view.y}-${view.m}`
  const left = value ? slotsForEvent(event, value, email).reduce((n, s) => n + s.left, 0) : 0

  return (
    <div className="datestep">
      <div className="cal-head">
        <p className="card-lead">
          เลือกวันที่สะดวกสัมภาษณ์
          <br />
          <span className="muted">{eventLabel(event)}</span>
        </p>
        <div className="cal-nav">
          <button className="icon-btn" onClick={() => go(-1)} disabled={!canPrev} aria-label="เดือนก่อนหน้า">
            <Chevron dir="left" />
          </button>
          <div className="cal-month">
            <AnimatePresence mode="popLayout" custom={dir} initial={false}>
              <motion.span
                key={monthKey}
                custom={dir}
                initial={{ y: dir * 18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: dir * -18, opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                {MONTHS_TH[view.m]} {view.y + 543}
              </motion.span>
            </AnimatePresence>
          </div>
          <button className="icon-btn" onClick={() => go(1)} disabled={!canNext} aria-label="เดือนถัดไป">
            <Chevron />
          </button>
        </div>
      </div>

      <div className="cal-week">
        {WEEKDAYS_MIN_TH.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>

      <div className="cal-clip">
        <AnimatePresence mode="popLayout" custom={dir} initial={false}>
          <motion.div
            key={monthKey}
            className="cal-grid"
            custom={dir}
            initial={{ x: dir * 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: dir * -40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          >
            {cells.map((d, i) => {
              if (!d) return <span key={`e${i}`} />
              const st = dayStatusForEvent(event, d, email)
              const picked = !!value && sameDay(value, d)
              const isToday = sameDay(d, today())
              const disabled = st !== 'open'
              return (
                <motion.button
                  key={i}
                  className={`day ${st} ${picked ? 'picked' : ''} ${isToday ? 'today' : ''}`}
                  disabled={disabled}
                  onClick={() => onChange(d)}
                  aria-pressed={picked}
                  aria-label={`${formatLong(d)}${st === 'full' ? ' คิวเต็ม' : ''}`}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.012 * i, type: 'spring', stiffness: 420, damping: 26 }}
                  whileHover={disabled ? undefined : { scale: 1.12 }}
                  whileTap={disabled ? undefined : { scale: 0.92 }}
                >
                  {picked && (
                    <motion.span
                      layoutId="day-picked"
                      className="day-bg"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                  <span className="day-n">{d.getDate()}</span>
                  {st === 'open' && !picked && <i className="day-dot" />}
                </motion.button>
              )
            })}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="cal-foot">
        <div className="legend">
          <span>
            <i className="day-dot" /> มีคิวว่าง
          </span>
          <span>
            <i className="legend-full" /> คิวเต็ม
          </span>
        </div>
        <div className="picked-info" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            {value ? (
              <motion.p key={value.toDateString()} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
                {formatLong(value)} <span className="muted">· เหลือ {left} คิว</span>
              </motion.p>
            ) : (
              <motion.p key="none" className="muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                แตะวันที่มีจุดเหลืองเพื่อเลือก
              </motion.p>
            )}
          </AnimatePresence>
        </div>
        <motion.button
          className="btn-brand"
          disabled={!value}
          onClick={onNext}
          whileHover={value ? { y: -2 } : undefined}
          whileTap={value ? { scale: 0.97 } : undefined}
        >
          เลือกเวลา
        </motion.button>
      </div>
    </div>
  )
}
