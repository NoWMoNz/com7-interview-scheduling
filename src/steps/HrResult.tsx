import { motion, useReducedMotion } from 'framer-motion'
import { Confetti } from '../components/Confetti'
import type { Slip } from '../../supabase/functions/_shared/person'

export type HrMode = 'passed' | 'waiting' | 'failed' | 'contact'

const LOOK = {
  passed: {
    tone: 'pass',
    stamp: 'ผ่านสัมภาษณ์',
    note: 'กรอกข้อมูลส่วนตัวให้ครบเรียบร้อยถูกต้อง',
  },
  waiting: {
    tone: 'wait',
    stamp: 'รอสัมภาษณ์',
    note: 'รอติดต่อนัดสัมภาษณ์ ในรอบถัดไป',
  },
  failed: {
    tone: 'fail',
    stamp: 'ไม่ผ่านสัมภาษณ์',
    note: 'ขอบคุณที่สนใจสมัครเข้าร่วมโครงการ ขอบคุณครับ',
  },
  contact: {
    tone: 'wait',
    stamp: 'ติดต่อ HR',
    note: 'ยังนัดสัมภาษณ์ทางเว็บไม่ได้ ติดต่อทีม HR เพื่อตรวจสอบอีกครั้ง',
  },
}

/** 1103701234567 → 1-1037-01234-56-7, as it is printed on the card */
const cardNumber = (id: string) => id.replace(/^(\d)(\d{4})(\d{5})(\d{2})(\d)$/, '$1-$2-$3-$4-$5')

type Props = {
  mode: HrMode
  slip: Slip
  /** the one they signed in with */
  nationalId: string
  onNext?: () => void
  onBack: () => void
}

/**
 * HR's first interview, shown as the candidate's own result slip: who they are on top, the verdict stamped on the
 * tear-off part. The same slip for every outcome.
 */
export function HrResult({ mode, slip, nationalId, onNext, onBack }: Props) {
  const look = LOOK[mode]
  const still = useReducedMotion()
  const rows = [
    ['ชื่อ', slip.name],
    ['สถานศึกษา', slip.school],
    ['เลขบัตรประชาชน', cardNumber(nationalId)],
  ]

  return (
    <div className="resultstep">
      <p className="card-lead">ผลสัมภาษณ์รอบที่ 1</p>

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
              initial={still ? false : { opacity: 0, scale: 1.25 }}
              animate={{ opacity: 1, scale: 1 }}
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
            ยืนยันข้อมูล
          </motion.button>
        )}
      </div>
    </div>
  )
}
