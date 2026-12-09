import { motion } from 'framer-motion'
import { formatShort } from '../data'
import { formatRange, fromIso, type EventDef } from '../events'
import { eventAvailability, useStore, type EventState } from '../store'

type Props = {
  /** events HR has switched on */
  events: EventDef[]
  email?: string
  value: string | null
  onPick: (ev: EventDef) => void
}

const BADGE: Record<EventState, (left: number, ev: EventDef) => string> = {
  open: (left) => `คิวว่าง ${left}`,
  full: () => 'คิวเต็ม',
  upcoming: (_, ev) => `เปิดจอง ${formatShort(fromIso(ev.bookFrom))}`,
  ended: () => 'ปิดรับจองแล้ว',
}

export function EventStep({ events, email, value, onPick }: Props) {
  useStore() // re-render when seats are taken in another tab
  // open events first, then the ones that cannot be booked
  const rows = events
    .map((ev) => ({ ev, ...eventAvailability(ev, email) }))
    .sort((a, b) => Number(b.state === 'open') - Number(a.state === 'open') || a.ev.createdAt - b.ev.createdAt)

  return (
    <div className="eventstep">
      <p className="card-lead">
        เลือกภาคที่สนใจ
        <br />
        <span className="muted">เลือกภาคที่อยากฝึกงาน แล้วค่อยเลือกวันและเวลาสัมภาษณ์</span>
      </p>

      {rows.length === 0 ? (
        <p className="ev-empty">ตอนนี้ยังไม่มีภาคที่เปิดรับสัมภาษณ์ กลับมาดูใหม่เร็ว ๆ นี้ได้เลย</p>
      ) : (
        <div className="evgrid">
          {rows.map(({ ev, state, left }, i) => {
            const open = state === 'open'
            return (
              <motion.button
                key={ev.id}
                className={`evcard ${state} ${value === ev.id ? 'picked' : ''}`}
                disabled={!open}
                onClick={() => onPick(ev)}
                aria-pressed={value === ev.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.06 * i, type: 'spring', stiffness: 300, damping: 26 }}
                whileHover={open ? { y: -3 } : undefined}
                whileTap={open ? { scale: 0.985 } : undefined}
              >
                <span className="ev-name">{ev.name}</span>
                <span className="ev-meta">
                  สัมภาษณ์ {formatRange(ev.interviewFrom, ev.interviewTo)} · {ev.minutes} นาที
                </span>
                <span className="ev-meta">เปิดจองถึง {formatShort(fromIso(ev.bookUntil))}</span>
                <span className="ev-foot">
                  <span className={`ev-badge ${state}`}>{BADGE[state](left, ev)}</span>
                  {open && <span className="ev-go">เลือกภาคนี้ →</span>}
                </span>
              </motion.button>
            )
          })}
        </div>
      )}
    </div>
  )
}
