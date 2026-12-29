import { motion, useReducedMotion } from 'framer-motion'
import { Confetti } from '../components/Confetti'
import type { Slip } from '../../supabase/functions/_shared/person'

export type HrMode = 'passed' | 'waiting' | 'failed' | 'contact'

const LOOK = {
  passed: {
    tone: 'pass',
    stamp: 'ผ่าน',
    note: 'ต่อไปกรอกข้อมูลใบสมัครส่วนที่ยังขาด แล้วเลือกวันสัมภาษณ์',
  },
  waiting: {
    tone: 'wait',
    stamp: 'รอผล',
    note: 'ทีม HR ยังพิจารณาผลของคุณอยู่ กลับมาดูใหม่ได้ด้วยเลขบัตรและเบอร์โทรเดิม',
  },
  failed: {
    tone: 'fail',
    stamp: 'ไม่ผ่าน',
    note: 'ขอบคุณที่สนใจร่วมงานกับ COM7 และหวังว่าจะได้พบกันอีก',
  },
  contact: {
    tone: 'wait',
    stamp: 'ติดต่อ HR',
    note: 'ยังนัดสัมภาษณ์ทางเว็บไม่ได้ ติดต่อทีม HR เพื่อตรวจสอบอีกครั้ง',
  },
}

/**
 * HR's first interview, shown as the candidate's own result slip: who they are and who interviewed them on top,
 * the verdict stamped on the tear-off part. The same slip for every outcome.
 */
export function HrResult({ mode, slip, onNext, onBack }: { mode: HrMode; slip: Slip; onNext?: () => void; onBack: () => void }) {
  const look = LOOK[mode]
  const still = useReducedMotion()
  const rows = [
    ['ชื่อ', slip.name],
    ['สถานศึกษา', slip.school],
    ['TA สัมภาษณ์', slip.ta],
  ]

  return (
    <div className="resultstep">
      <p className="card-lead">
        สัมภาษณ์ HR รอบที่ 1
        <br />
        <span className="muted">ใบแจ้งผลสัมภาษณ์</span>
      </p>

      <div className={`slip slip-${look.tone}`}>
        {mode === 'passed' && <Confetti />}
        <dl className="slip-who">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value || '-'}</dd>
            </div>
          ))}
        </dl>
        <dl className="slip-verdict">
          <dt>สถานะผลสัมภาษณ์</dt>
          <dd>
            <motion.span
              className="slip-stamp"
              initial={still ? false : { opacity: 0, scale: 1.9, rotate: -18 }}
              animate={{ opacity: 1, scale: 1, rotate: -6 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24, delay: 0.45 }}
            >
              {slip.absent || look.stamp}
            </motion.span>
          </dd>
        </dl>
      </div>

      <p className="res-body slip-note">{look.note}</p>

      <div className="slip-actions">
        <button type="button" className="link-btn" onClick={onBack}>
          {onNext ? 'ออก' : 'กลับ'}
        </button>
        {onNext && (
          <motion.button className="btn-brand" type="button" whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} onClick={onNext}>
            สมัครสมาชิกต่อ
          </motion.button>
        )}
      </div>
    </div>
  )
}
