import { motion } from 'framer-motion'
import { Confetti } from '../components/Confetti'
import type { EventDef } from '../events'
import { realEmail } from '../application'
import type { Result } from '../store'

type Props = {
  email: string
  event: Pick<EventDef, 'name'>
  result: Result
  /** where someone who passed goes */
  shop?: string
  /** other events that can still be booked: only matters after a "fail" */
  hasOthers?: boolean
  onOther?: () => void
  /** shown inside the HR page: no confetti */
  preview?: boolean
}

// HR records pass / fail / pending. "pending" reads as "still being considered", and the reason HR typed is never shown.
type Tone = 'pass' | 'wait' | 'fail'
const toneOf = (r: Result): Tone => (r === 'pass' ? 'pass' : r === 'fail' ? 'fail' : 'wait')

const PILL: Record<Tone, string> = {
  pass: 'ผ่านการสัมภาษณ์',
  wait: 'อยู่ระหว่างพิจารณา',
  fail: 'ยังไม่ผ่านรอบนี้',
}

export function ResultStep({ email, event, result, shop, hasOthers, onOther, preview }: Props) {
  const tone = toneOf(result)
  const mail = realEmail(email)

  const title =
    tone === 'pass' ? 'ยินดีด้วย คุณผ่านการสัมภาษณ์' : tone === 'fail' ? 'ขอบคุณที่มาสัมภาษณ์กับเรา' : 'ผลของคุณอยู่ระหว่างพิจารณา'
  const body =
    tone === 'pass'
      ? `คุณผ่านการสัมภาษณ์${event.name} ขอบคุณที่สละเวลามาสัมภาษณ์กับเรา`
      : tone === 'fail'
        ? `รอบนี้คุณยังไม่ได้ไปต่อใน${event.name} เราขอบคุณที่สนใจร่วมงานกับ COM7 และหวังว่าจะได้พบกันอีก`
        : `ทีม HR ยังพิจารณาผลของคุณอยู่ จะติดต่อกลับ${mail ? `ทางอีเมล ${mail}` : 'ทางเบอร์โทรของคุณ'} เมื่อมีความคืบหน้า ตอนนี้ยังไม่ต้องทำอะไรเพิ่ม`

  const next = mail
    ? [`ทีม HR จะส่งรายละเอียดขั้นตอนต่อไปไปที่อีเมล ${mail}`, 'ตรวจกล่องอีเมลและโฟลเดอร์สแปมเป็นระยะ']
    : ['ทีม HR จะติดต่อแจ้งรายละเอียดขั้นตอนต่อไปทางเบอร์โทรของคุณ']

  return (
    <div className={`resultstep res-${tone}`} style={{ scrollMarginTop: 96 }}>
      <div className="wait-top">
        <p className="card-lead">
          ผลสัมภาษณ์
          <br />
          <span className="muted">{event.name}</span>
        </p>
        <span className={`status ${tone === 'pass' ? 'ok' : tone === 'fail' ? 'still' : ''}`}>
          <i className="status-dot" />
          {PILL[tone]}
        </span>
      </div>

      <motion.div
        className="res-hero"
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22, delay: 0.1 }}
      >
        {tone === 'pass' && !preview && <Confetti />}
        <h3 className="res-title">{title}</h3>
        <p className="res-body">{body}</p>
        {tone === 'pass' && shop && (
          <p className="res-body">
            ร้านที่ไปฝึกงาน <strong>{shop}</strong>
          </p>
        )}
      </motion.div>

      {tone === 'pass' && (
        <div className="res-next">
          <p className="res-next-head">ขั้นตอนต่อไป</p>
          <ol>
            {next.map((t, i) => (
              <motion.li key={t} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35 + i * 0.08 }}>
                <span className="res-next-n">{i + 1}</span>
                <span>{t}</span>
              </motion.li>
            ))}
          </ol>
        </div>
      )}

      {tone === 'fail' &&
        (hasOthers ? (
          <div className="res-actions">
            <motion.button className="btn-brand" type="button" whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} onClick={onOther}>
              ดูอีเวนต์อื่นที่เปิดรับ
            </motion.button>
          </div>
        ) : (
          <p className="res-note">ตอนนี้ยังไม่มีอีเวนต์อื่นที่เปิดรับ กลับมาดูใหม่ได้เมื่อ HR เปิดอีเวนต์ใหม่</p>
        ))}
    </div>
  )
}
