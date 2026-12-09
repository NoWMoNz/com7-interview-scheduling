import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Copy } from '../components/icons'
import { formatShort, interviewDateTime, queueCode, type Slot } from '../data'
import { formatAnnounceAt, type EventDef } from '../events'
import { CANCEL_LOCK_MS, bookableDays, shortLink, type InterviewStatus } from '../store'

type Props = {
  event: EventDef
  date: Date
  slot: Slot
  /** the room link; '' while the Meet room is still being made */
  meet: string
  /** what to say while there is no link */
  meetWaiting: string
  /** HR's mark for this interview */
  status: InterviewStatus
  /** when HR scheduled the results to open, if they did */
  announceAt?: number
  onReschedule: () => void
  /** after a no-show: pick another event instead */
  onOtherEvent: () => void
  onCancel: () => void
  toast: (t: string) => void
}

function Digits({ value, pad = 2 }: { value: number; pad?: number }) {
  const s = String(value).padStart(pad, '0')
  return (
    <span className="digits">
      {s.split('').map((ch, i) => (
        <span className="digit" key={i}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={ch}
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: '0%', opacity: 1 }}
              exit={{ y: '-100%', opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              {ch}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  )
}

function useCountdown(target: Date) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const diff = Math.max(0, target.getTime() - now)
  const s = Math.floor(diff / 1000)
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60, now }
}

export function WaitingStep({ event, date, slot, meet, meetWaiting, status, announceAt, onReschedule, onOtherEvent, onCancel, toast }: Props) {
  const target = interviewDateTime(date, slot.time)
  const { d, h, m, s, now } = useCountdown(target)
  const [hrOk, setHrOk] = useState(false)
  const [checks, setChecks] = useState<boolean[]>([false, false, false])

  // upcoming: counting down · over: interviewed (or the time has passed), waiting for results · noshow: HR marked it missed
  // (the countdown ticks every second, so this is re-read as the interview time passes)
  const over = status === 'done' || (status === 'waiting' && now >= interviewDateTime(date, slot.end).getTime())
  const phase = status === 'noshow' ? 'noshow' : over ? 'over' : 'upcoming'
  // cancelling or moving closes 24 hours before the interview (the database enforces it too)
  const lockAt = new Date(target.getTime() - CANCEL_LOCK_MS)
  const locked = phase === 'upcoming' && now >= lockAt.getTime()

  useEffect(() => {
    if (phase !== 'upcoming') return
    const id = window.setTimeout(() => {
      setHrOk(true)
      toast('HR ยืนยันคิวของคุณแล้ว')
    }, 4500)
    return () => window.clearTimeout(id)
  }, [toast, phase])

  const todo = ['เตรียมผลงานหรือพอร์ตโฟลิโอให้พร้อมแชร์หน้าจอ', 'ทดสอบกล้องและไมโครโฟนก่อนเริ่ม 15 นาที', 'ทบทวนโปรเจกต์ที่ภูมิใจ 2 ชิ้น']
  const done = checks.filter(Boolean).length

  if (phase === 'noshow') {
    const canRebook = bookableDays(event).length > 0
    return (
      <div className="waitstep">
        <div className="wait-top">
          <p className="card-lead">
            ไม่ได้เข้าสัมภาษณ์
            <br />
            <span className="muted">
              {event.name} · คิว {queueCode(slot)} · {formatShort(date)} {slot.time} น.
            </span>
          </p>
          <span className="status still">
            <i className="status-dot" />
            ไม่เข้าร่วม
          </span>
        </div>
        <div className="res-hero">
          <h3 className="res-title">คุณไม่ได้เข้าสัมภาษณ์ตามนัด</h3>
          <p className="res-body">
            {canRebook
              ? 'ไม่เป็นไร จองคิวใหม่ได้เลย ถ้ามีเหตุจำเป็นหรืออยากให้ HR ช่วย ติดต่อ hr@comm7.co'
              : 'ตอนนี้อีเวนต์นี้ไม่มีวันให้จองใหม่แล้ว เลือกอีเวนต์อื่น หรือติดต่อ hr@comm7.co'}
          </p>
        </div>
        <div className="actions">
          <button className="link-btn" onClick={onOtherEvent}>
            เลือกอีเวนต์อื่น
          </button>
          {canRebook && (
            <motion.button className="btn-brand" whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} onClick={onReschedule}>
              จองคิวใหม่
            </motion.button>
          )}
        </div>
      </div>
    )
  }

  if (phase === 'over') {
    return (
      <div className="waitstep">
        <div className="wait-top">
          <p className="card-lead">
            รอประกาศผล
            <br />
            <span className="muted">
              {event.name} · คิว {queueCode(slot)} · {slot.time}–{slot.end} น.
            </span>
          </p>
          <span className="status ok">
            <i className="status-dot" />
            สัมภาษณ์แล้ว
          </span>
        </div>
        <div className="res-hero">
          <h3 className="res-title">สัมภาษณ์เสร็จแล้ว ขอบคุณที่มานะ</h3>
          <p className="res-body">
            {announceAt
              ? 'HR จะประกาศผล ' + formatAnnounceAt(announceAt)
              : 'HR ยังไม่กำหนดวันประกาศผล เมื่อประกาศแล้วหน้านี้จะแสดงผลให้เอง ไม่ต้องรีเฟรช'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="waitstep">
      <div className="wait-top">
        <p className="card-lead">
          รอสัมภาษณ์
          <br />
          <span className="muted">
            {event.name} · คิว {queueCode(slot)} · {slot.time}–{slot.end} น.
          </span>
        </p>
        <span className={`status ${hrOk ? 'ok' : ''}`}>
          <i className="status-dot" />
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={String(hrOk)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              {hrOk ? 'ยืนยันแล้ว' : 'รอ HR ยืนยัน'}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>

      <div className="countdown" role="timer" aria-label="เวลาที่เหลือก่อนสัมภาษณ์">
        {(
          [
            [d, 'วัน'],
            [h, 'ชั่วโมง'],
            [m, 'นาที'],
            [s, 'วินาที'],
          ] as const
        ).map(([v, label], i) => (
          <motion.div
            className="cd-box"
            key={label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.08, type: 'spring', stiffness: 260, damping: 20 }}
          >
            <Digits value={v} />
            <small>{label}</small>
          </motion.div>
        ))}
      </div>

      {announceAt && <p className="wait-announce">ประกาศผลสัมภาษณ์ {formatAnnounceAt(announceAt)}</p>}

      <div className="meet">
        <span>
          <small className="muted">ลิงก์เข้าห้องสัมภาษณ์</small>
          {meet ? (
            <strong>
              <a href={meet} target="_blank" rel="noreferrer">
                {shortLink(meet)}
              </a>
            </strong>
          ) : (
            <strong className="meet-wait">{meetWaiting} · คำเชิญจะส่งเข้าอีเมลของคุณด้วย</strong>
          )}
        </span>
        {meet && (
          <motion.button
            className="icon-btn"
            whileTap={{ scale: 0.88 }}
            onClick={() => {
              void navigator.clipboard?.writeText(meet)
              toast('คัดลอกลิงก์แล้ว')
            }}
            aria-label="คัดลอกลิงก์"
          >
            <Copy />
          </motion.button>
        )}
      </div>

      <div className="todo">
        <p className="todo-head">
          เตรียมตัวก่อนวันสัมภาษณ์ <span className="muted">{done}/3</span>
        </p>
        <div className="todo-bar">
          <motion.i animate={{ width: `${(done / 3) * 100}%` }} transition={{ type: 'spring', stiffness: 200, damping: 24 }} />
        </div>
        <ul>
          {todo.map((t, i) => (
            <motion.li key={t} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.07 }}>
              <button
                className={`chk ${checks[i] ? 'on' : ''}`}
                role="checkbox"
                aria-checked={checks[i]}
                onClick={() => setChecks((c) => c.map((v, j) => (j === i ? !v : v)))}
              >
                <span className="chk-box">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#22252B" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                    <motion.path d="m5 12.500 4.500 4.500L19 7.500" initial={false} animate={{ pathLength: checks[i] ? 1 : 0 }} transition={{ duration: 0.25 }} />
                  </svg>
                </span>
                <span className="chk-text">{t}</span>
              </button>
            </motion.li>
          ))}
        </ul>
      </div>

      <p className="wait-lock">
        {locked
          ? 'ยกเลิกหรือเลื่อนนัดไม่ได้แล้ว เพราะเหลือไม่ถึง 24 ชั่วโมงก่อนสัมภาษณ์ ถ้ามีเหตุจำเป็นติดต่อ hr@comm7.co'
          : `ยกเลิกหรือเลื่อนนัดได้ถึง ${formatShort(lockAt)} ${String(lockAt.getHours()).padStart(2, '0')}:${String(lockAt.getMinutes()).padStart(2, '0')} น. (ก่อนสัมภาษณ์ 24 ชั่วโมง)`}
      </p>

      <div className="actions">
        <button className="link-btn danger" onClick={onCancel} disabled={locked}>
          ยกเลิกคิว
        </button>
        <button className="link-btn" onClick={onReschedule} disabled={locked}>
          เลื่อนนัด
        </button>
        <motion.button className="btn-brand" whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} onClick={() => toast('เพิ่มนัดลงปฏิทินแล้ว')}>
          เพิ่มลงปฏิทิน
        </motion.button>
      </div>
    </div>
  )
}
