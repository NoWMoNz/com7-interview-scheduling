import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { formatShort } from '../data'
import { formatRange, fromIso, type EventDef } from '../events'
import { eventAvailability, sameRegion, useStore, type EventState, type RosterCheck } from '../store'

/** what HR's applicant sheet says about the signed-in candidate ('checking' while it is being read) */
export type RosterView = RosterCheck | { status: 'checking' }

type Props = {
  /** events HR has switched on */
  events: EventDef[]
  email?: string
  value: string | null
  onPick: (ev: EventDef) => void
  /** unset = no sheet check (the public list for people not signed in yet) */
  roster?: RosterView
  onRetryRoster?: () => void
}

const BADGE: Record<EventState, (left: number, ev: EventDef) => string> = {
  open: (left) => `คิวว่าง ${left}`,
  full: () => 'คิวเต็ม',
  upcoming: (_, ev) => `เปิดจอง ${formatShort(fromIso(ev.bookFrom))}`,
  ended: () => 'ปิดรับจองแล้ว',
}

/** the sheet says this person cannot book at all */
const BLOCKED: Partial<Record<RosterView['status'], string>> = {
  failed: 'ขออภัย ผลสัมภาษณ์ของคุณไม่ผ่านเกณฑ์ จึงจองคิวสัมภาษณ์รอบนี้ไม่ได้',
  not_passed: 'ยังไม่มีผลผ่านสัมภาษณ์ HR รอบที่ 1 จึงยังจองคิวไม่ได้ รอประกาศผลหรือติดต่อ HR',
  no_id: 'บัญชีนี้ยังไม่มีเลขบัตรประชาชน ติดต่อ HR เพื่อเพิ่มข้อมูลก่อนจองคิว',
}

export function EventStep({ events, email, value, onPick, roster, onRetryRoster }: Props) {
  useStore() // re-render when seats are taken in another tab
  const [warn, setWarn] = useState<string | null>(null)
  const region = roster?.status === 'ok' ? roster.region : ''
  const mine = (ev: EventDef) => !region || sameRegion(ev.name, region)

  // open events first (their own region first of all), then the ones that cannot be booked
  const rows = events
    .map((ev) => ({ ev, ...eventAvailability(ev, email) }))
    .sort(
      (a, b) =>
        Number(mine(b.ev)) - Number(mine(a.ev)) ||
        Number(b.state === 'open') - Number(a.state === 'open') ||
        a.ev.createdAt - b.ev.createdAt,
    )

  const pick = (ev: EventDef) => {
    if (roster?.status === 'checking') return setWarn('กำลังตรวจสอบรายชื่อผู้สมัคร รอสักครู่แล้วเลือกอีกครั้ง')
    if (!mine(ev)) return setWarn(`คุณได้รับคัดเลือกให้ฝึกงานที่${region} เลือกได้เฉพาะ${region}เท่านั้น`)
    setWarn(null)
    onPick(ev)
  }

  const blocked = roster ? BLOCKED[roster.status] : undefined
  if (blocked) {
    return (
      <div className="eventstep">
        <p className="card-lead">
          เลือกภาคที่สนใจ
          <br />
          <span className="muted">ตรวจสอบจากรายชื่อผู้สมัครของ HR</span>
        </p>
        <p className="ev-blocked" role="alert">
          {blocked}
        </p>
      </div>
    )
  }

  return (
    <div className="eventstep">
      <p className="card-lead">
        เลือกภาคที่สนใจ
        <br />
        <span className="muted">
          {region
            ? `ภาคที่คุณได้รับคัดเลือกคือ ${region} เลือกภาคนี้แล้วค่อยเลือกวันและเวลาสัมภาษณ์`
            : 'เลือกภาคที่อยากฝึกงาน แล้วค่อยเลือกวันและเวลาสัมภาษณ์'}
        </span>
      </p>

      {roster?.status === 'checking' && <p className="ev-note">กำลังตรวจสอบรายชื่อผู้สมัคร…</p>}
      {roster?.status === 'unavailable' && (
        <p className="ev-note">
          ตรวจสอบรายชื่อผู้สมัครไม่ได้ชั่วคราว{' '}
          {onRetryRoster && (
            <button type="button" className="link-btn" onClick={onRetryRoster}>
              ลองอีกครั้ง
            </button>
          )}
        </p>
      )}
      {region && !events.some((ev) => sameRegion(ev.name, region)) && (
        <p className="ev-note">ตอนนี้{region}ยังไม่เปิดรับสัมภาษณ์ กลับมาดูใหม่เร็ว ๆ นี้ได้เลย</p>
      )}

      <AnimatePresence initial={false}>
        {warn && (
          <motion.p
            key={warn}
            className="form-error ev-warn"
            role="alert"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1, x: [0, -8, 7, -4, 0] }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            {warn}
          </motion.p>
        )}
      </AnimatePresence>

      {rows.length === 0 ? (
        <p className="ev-empty">ตอนนี้ยังไม่มีภาคที่เปิดรับสัมภาษณ์ กลับมาดูใหม่เร็ว ๆ นี้ได้เลย</p>
      ) : (
        <div className="evgrid">
          {rows.map(({ ev, state, left }, i) => {
            const open = state === 'open'
            const own = mine(ev)
            return (
              <motion.button
                key={ev.id}
                className={`evcard ${state} ${value === ev.id ? 'picked' : ''} ${own ? '' : 'notmine'} ${region && own ? 'mine' : ''}`}
                disabled={!open}
                onClick={() => pick(ev)}
                aria-pressed={value === ev.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.06 * i, type: 'spring', stiffness: 300, damping: 26 }}
                whileHover={open && own ? { y: -3 } : undefined}
                whileTap={open ? { scale: 0.985 } : undefined}
              >
                <span className="ev-name">{ev.name}</span>
                <span className="ev-meta">
                  สัมภาษณ์ {formatRange(ev.interviewFrom, ev.interviewTo)} · {ev.minutes} นาที
                </span>
                <span className="ev-meta">เปิดจองถึง {formatShort(fromIso(ev.bookUntil))}</span>
                <span className="ev-foot">
                  {own ? (
                    <span className={`ev-badge ${state}`}>{region ? 'ภาคของคุณ · ' : ''}{BADGE[state](left, ev)}</span>
                  ) : (
                    <span className="ev-badge">ไม่ใช่ภาคของคุณ</span>
                  )}
                  {open && own && <span className="ev-go">เลือกภาคนี้ →</span>}
                </span>
              </motion.button>
            )
          })}
        </div>
      )}
    </div>
  )
}
