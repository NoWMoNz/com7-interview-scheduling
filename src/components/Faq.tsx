import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

const FAQ: { q: string; a: string }[] = [
  {
    q: 'สัมภาษณ์ที่ไหน ต้องใช้อะไรบ้าง',
    a: 'สัมภาษณ์ออนไลน์ผ่าน Google Meet ลิงก์ห้องอยู่ในหน้ารอสัมภาษณ์และใน "การสมัครของฉัน" ใช้คอมพิวเตอร์หรือมือถือที่มีกล้องและไมโครโฟน',
  },
  {
    q: 'ควรเตรียมตัวอย่างไร',
    a: 'เตรียมผลงานหรือพอร์ตโฟลิโอให้พร้อมแชร์หน้าจอ ทดสอบกล้องและไมโครโฟนก่อนเริ่ม 15 นาที และทบทวนโปรเจกต์ที่ภูมิใจ 2 ชิ้น',
  },
  {
    q: 'อยากเปลี่ยนวันหรือเวลาสัมภาษณ์ทำอย่างไร',
    a: 'กด "ยกเลิกคิว" ในหน้ารอสัมภาษณ์ แล้วเลือกวันและคิวใหม่ได้ทันที ยกเลิกได้จนถึง 24 ชั่วโมงก่อนเวลาสัมภาษณ์ หลังจากนั้นระบบจะล็อก',
  },
  {
    q: 'ประกาศผลเมื่อไหร่ และดูผลที่ไหน',
    a: 'HR ประกาศผลตามเวลาของแต่ละภาค เมื่อถึงเวลา ผลจะเปิดขึ้นในหน้านี้เอง และดูย้อนหลังได้ที่ "การสมัครของฉัน"',
  },
  {
    q: 'แก้ข้อมูลในใบสมัครได้ไหม',
    a: 'ได้ เปิด "การสมัครของฉัน" แล้วกด "แก้ไขข้อมูล" รวมถึงเปลี่ยนไฟล์เรซูเม่ได้',
  },
  {
    q: 'ไม่ได้เข้าสัมภาษณ์ตามนัด ทำอย่างไร',
    a: 'ถ้าภาคนั้นยังมีวันให้จอง จองคิวใหม่ได้จากหน้ารอสัมภาษณ์ หรือเลือกภาคอื่น',
  },
]

export function Faq({ onBack }: { onBack: () => void }) {
  const [open, setOpen] = useState<number | null>(0)

  return (
    <div className="mypage">
      <button type="button" className="back-link" onClick={onBack}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m15 5-7 7 7 7" />
        </svg>
        กลับไปขั้นตอนการจอง
      </button>

      <div className="card-wrap">
        <span className="card-frame" aria-hidden />
        <section className="card faq" aria-label="คำถามที่พบบ่อย">
          {FAQ.map((f, i) => {
            const on = open === i
            return (
              <div key={f.q} className={`faq-item ${on ? 'on' : ''}`}>
                <button type="button" className="faq-q" aria-expanded={on} onClick={() => setOpen(on ? null : i)}>
                  <span className="faq-n">{String(i + 1).padStart(2, '0')}</span>
                  <span className="faq-t">{f.q}</span>
                  <span className="faq-x" aria-hidden />
                </button>
                <AnimatePresence initial={false}>
                  {on && (
                    <motion.div
                      className="faq-a"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <p>{f.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </section>
      </div>
    </div>
  )
}
