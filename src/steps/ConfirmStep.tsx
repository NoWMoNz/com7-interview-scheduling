import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Confetti } from '../components/Confetti'
import { Spinner } from '../components/icons'
import { formatLong, queueCode, type Slot } from '../data'
import type { EventDef } from '../events'
import { buLabel } from '../../supabase/functions/_shared/bu'

type Props = {
  event: EventDef
  date: Date
  slot: Slot
  note: string
  /** what the ticket says about the application; no row when the person has none on file */
  applicationNote?: string
  onNote: (v: string) => void
  onBack: () => void
  /** books the seat on the server: false when it could not (the parent says why) */
  onSubmit: () => Promise<boolean>
  onDone: () => void
}

const pause = (ms: number) => new Promise((r) => window.setTimeout(r, ms))

export function ConfirmStep({ event, date, slot, note, applicationNote, onNote, onBack, onSubmit, onDone }: Props) {
  const [phase, setPhase] = useState<'review' | 'sending' | 'done'>('review')

  const confirm = async () => {
    setPhase('sending')
    // the spinner stays a moment even on a fast network, so the stamp doesn't land abruptly
    const [ok] = await Promise.all([onSubmit(), pause(600)])
    if (!ok) return setPhase('review')
    setPhase('done')
    window.setTimeout(onDone, 1900)
  }

  const rows: [string, string][] = [
    ['ภาค', event.name],
    ...(event.bu ? [['BU', buLabel(event.bu)] as [string, string]] : []),
    ['วันที่', formatLong(date)],
    ['เวลา', `${slot.time} – ${slot.end} น.`],
    ['รูปแบบ', 'ออนไลน์ (Google Meet)'],
    ...(applicationNote ? [['ใบสมัคร', applicationNote] as [string, string]] : []),
  ]

  return (
    <div className="confirmstep">
      <p className="card-lead">
        ตรวจสอบรายละเอียดอีกครั้ง
        <br />
        <span className="muted">กดยืนยันแล้ว คิวนี้จะถูกกันไว้ให้คุณทันที</span>
      </p>

      <div className="ticket-wrap">
        <motion.div
          className="ticket"
          initial={{ rotateX: -12, y: 10 }}
          animate={{ rotateX: 0, y: 0 }}
          transition={{ type: 'spring', stiffness: 160, damping: 16 }}
        >
          <dl className="ticket-main">
            {rows.map(([k, v], i) => (
              <motion.div
                key={k}
                className="ticket-row"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.12 + i * 0.07 }}
              >
                <dt>{k}</dt>
                <dd>{v}</dd>
              </motion.div>
            ))}
          </dl>
          <div className="ticket-stub">
            <span className="stub-cap">คิวของคุณ</span>
            <motion.span
              className="stub-no"
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.4, type: 'spring', stiffness: 300, damping: 14 }}
            >
              {queueCode(slot)}
            </motion.span>
          </div>

          <AnimatePresence>
            {phase === 'done' && (
              <motion.div
                className="stamp"
                initial={{ scale: 2.4, opacity: 0, rotate: -24 }}
                animate={{ scale: 1, opacity: 1, rotate: -12 }}
                transition={{ type: 'spring', stiffness: 320, damping: 16 }}
              >
                จองแล้ว
              </motion.div>
            )}
          </AnimatePresence>
          {phase === 'done' && <Confetti />}
        </motion.div>
      </div>

      <label className="note">
        <span className="note-label">ข้อความถึง HR (ไม่บังคับ)</span>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => onNote(e.target.value)}
          placeholder="เช่น ขอ 10 นาทีสุดท้ายเพื่อแสดงงานเพิ่มเติม"
          disabled={phase !== 'review'}
        />
      </label>

      <div className="actions">
        <button className="link-btn" onClick={onBack} disabled={phase !== 'review'}>
          เปลี่ยนเวลา
        </button>
        <motion.button
          className={`btn-brand ${phase === 'done' ? 'ok' : ''}`}
          onClick={() => void confirm()}
          disabled={phase !== 'review'}
          whileHover={phase === 'review' ? { y: -2 } : undefined}
          whileTap={phase === 'review' ? { scale: 0.97 } : undefined}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={phase}
              className="btn-in"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16 }}
            >
              {phase === 'review' && 'ยืนยันการจอง'}
              {phase === 'sending' && (
                <>
                  <Spinner width={18} height={18} /> กำลังจองคิว
                </>
              )}
              {phase === 'done' && 'จองสำเร็จ'}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </div>
    </div>
  )
}
