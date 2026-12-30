import { motion } from 'framer-motion'

/** what happens from here to the final result; `slide` is the how-to slide that explains the step (src/guide/slides.ts) */
const STEPS = [
  { title: 'เช็คผลรอบที่ 1', text: 'กรอกเลขบัตรและเบอร์โทร', slide: 0 },
  { title: 'จองคิวสัมภาษณ์', text: 'เลือกภาค วัน และเวลาที่สะดวก', slide: 1 },
  { title: 'สัมภาษณ์ออนไลน์', text: 'เข้าห้องผ่าน Google Meet', slide: 5 },
  { title: 'ดูผลสัมภาษณ์', text: 'ผลขึ้นในหน้านี้เมื่อ HR ประกาศ', slide: 6 },
]

const ease = [0.16, 1, 0.3, 1] as const

/** the whole way through, under the company mark on the first page: each step opens the guide at that step */
export function EntryPath({ onOpen }: { onOpen: (slide: number) => void }) {
  return (
    <motion.nav className="path" aria-label="ขั้นตอนการสมัคร" exit={{ opacity: 0, transition: { duration: 0.18 } }}>
      <ol>
        {STEPS.map((s, i) => (
          <motion.li
            key={s.title}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.7 + i * 0.12, ease }}
          >
            <button type="button" className={`path-step ${i === 0 ? 'now' : ''}`} aria-current={i === 0 ? 'step' : undefined} onClick={() => onOpen(s.slide)}>
              <span className="path-node">
                <span>{i + 1}</span>
              </span>
              <span className="path-text">
                <b>{s.title}</b>
                <span>{s.text}</span>
              </span>
              <svg className="path-go" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m9 5 7 7-7 7" />
              </svg>
            </button>
          </motion.li>
        ))}
      </ol>
    </motion.nav>
  )
}
