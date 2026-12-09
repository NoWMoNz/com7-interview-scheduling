import { useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { formatLong, type Slot } from '../data'
import type { EventDef } from '../events'
import { slotsForEvent, useStore } from '../store'

type Props = {
  event: EventDef
  date: Date
  email?: string
  slot: Slot | null
  onSlot: (s: Slot) => void
  onBack: () => void
  onNext: () => void
}

export function TimeStep({ event, date, email, slot, onSlot, onBack, onNext }: Props) {
  const { seats, bookings } = useStore() // seats other people take show up live
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `seats` and `bookings` are what slotsForEvent reads
  const slots = useMemo(() => slotsForEvent(event, date, email), [event, date, email, seats, bookings])
  const groups: { label: string; items: Slot[] }[] = [
    { label: 'ช่วงเช้า', items: slots.filter((s) => s.period === 'morning') },
    { label: 'ช่วงบ่าย', items: slots.filter((s) => s.period === 'afternoon') },
  ].filter((g) => g.items.length > 0)
  let n = 0

  return (
    <div className="timestep">
      <div className="time-top">
        <p className="card-lead">
          เลือกเวลาที่สะดวก
          <br />
          <span className="muted">{formatLong(date)} · สัมภาษณ์ออนไลน์ {event.minutes} นาที</span>
        </p>
      </div>

      {groups.map((g) => (
        <div key={g.label} className="slot-group">
          <p className="slot-label">{g.label}</p>
          <div className="slots">
            {g.items.map((s) => {
              const i = n++
              const picked = slot?.time === s.time
              return (
                <motion.button
                  key={s.time}
                  className={`slot ${s.taken ? 'taken' : ''} ${picked ? 'picked' : ''}`}
                  disabled={s.taken}
                  onClick={() => onSlot(s)}
                  aria-pressed={picked}
                  initial={{ opacity: 0, y: 14, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: 0.04 * i, type: 'spring', stiffness: 380, damping: 26 }}
                  whileHover={s.taken ? undefined : { y: -3 }}
                  whileTap={s.taken ? undefined : { scale: 0.95 }}
                >
                  {picked && (
                    <motion.span
                      layoutId="slot-picked"
                      className="slot-bg"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    />
                  )}
                  <span className="slot-time">{s.time}</span>
                  <span className="slot-q">{s.taken ? 'คิวเต็ม' : event.capacity > 1 ? `เหลือ ${s.left} ที่` : `คิวที่ ${s.queue}`}</span>
                </motion.button>
              )
            })}
          </div>
        </div>
      ))}

      <div className="actions">
        <button className="link-btn" onClick={onBack}>
          เปลี่ยนวัน
        </button>
        <AnimatePresence initial={false}>
          {slot && (
            <motion.span
              className="muted slot-sum"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
            >
              {slot.time}–{slot.end} น.
            </motion.span>
          )}
        </AnimatePresence>
        <motion.button
          className="btn-brand"
          disabled={!slot}
          onClick={onNext}
          whileHover={slot ? { y: -2 } : undefined}
          whileTap={slot ? { scale: 0.97 } : undefined}
        >
          ตรวจสอบการจอง
        </motion.button>
      </div>
    </div>
  )
}
