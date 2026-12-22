// The student guide: one 1080×1350 card per page, built from the screenshots guide/shoot.mjs takes.
// Open /guide/student.html?page=1 on the dev server to see a page; guide/render.mjs saves them all as PNG.

import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import '@fontsource/prompt/400.css'
import '@fontsource/prompt/500.css'
import '@fontsource/prompt/600.css'
import '@fontsource/ibm-plex-sans-thai/400.css'
import '@fontsource/ibm-plex-sans-thai/500.css'
import '../src/index.css'
import './guide.css'
import { Illustration, type Mood } from '../src/components/Illustration'
import boxes from '../src/guide/shots.json'

export const SITE = 'com7-interview-scheduling.vercel.app'

type Box = { x: number; y: number; w: number; h: number }
type ShotName = keyof typeof boxes
/** a phone showing part of a screenshot: `top` is where the screen starts on the page (css px) */
type Phone = { shot: ShotName; top: number; rings: { mark: string; label: string; side?: 'left' | 'right' | 'below' | 'above' | 'below-left' }[] }
type Tip = { b: string; t?: string }
type Page =
  | { kind: 'cover' }
  | { kind: 'one'; step: number; title: string; hl: string; lead: string; phone: Phone; tips: Tip[]; mood: Mood; say: string; suit?: boolean }
  | { kind: 'two'; step: number | string; title: string; hl: string; lead: string; phones: [Phone, Phone]; captions: [string, string]; tips: Tip[] }

const STEPS = ['สมัครสมาชิก', 'กรอกใบสมัคร', 'เลือกภาค', 'เลือกวันและเวลา', 'ยืนยันการจอง', 'เข้าสัมภาษณ์ทาง Google Meet']

const PAGES: Page[] = [
  { kind: 'cover' },
  {
    kind: 'one',
    step: 1,
    title: 'สร้างบัญชี',
    hl: 'สมัครสมาชิก',
    lead: 'ยังไม่มีบัญชี กด "สมัครสมาชิก" ใต้ปุ่มเข้าสู่ระบบ',
    phone: { shot: '02-register', top: 472, rings: [{ mark: 'next', label: 'กรอกครบแล้วกด "ถัดไป"', side: 'below' }] },
    tips: [
      { b: 'ใช้อีเมลที่ใช้งานอยู่', t: 'คำเชิญสัมภาษณ์และขั้นตอนต่อไปจะส่งไปที่อีเมลนี้' },
      { b: 'ใส่เลขบัตรกับเบอร์โทรก่อน', t: 'ถ้าเคยยื่นใบสมัครฝึกงานไว้ ระบบจะเติมข้อมูลให้ เลขบัตรแก้ภายหลังไม่ได้' },
      { b: 'รหัสผ่านอย่างน้อย 6 ตัวอักษร', t: 'จำไว้ใช้เข้าสู่ระบบครั้งต่อไป' },
      { b: 'มีบัญชีแล้ว?', t: 'กรอกอีเมลและรหัสผ่าน แล้วกด "เข้าสู่ระบบ" ได้เลย' },
    ],
    mood: 'welcome',
    say: 'เริ่มตรงนี้เลย!',
  },
  {
    kind: 'one',
    step: 2,
    title: 'กรอกใบสมัคร',
    hl: '5 ส่วน',
    lead: 'กรอกครั้งเดียว ใช้ได้ทุกภาค แก้ไขภายหลังได้',
    phone: { shot: '03-application', top: 420, rings: [{ mark: 'steps', label: '' }] },
    tips: [
      { b: 'งานที่สมัคร', t: 'จังหวัดที่สะดวกทำงาน เลือกได้ 3 จังหวัด' },
      { b: 'ข้อมูลส่วนตัว' },
      { b: 'สถานภาพและช่องทางติดต่อ' },
      { b: 'สถานศึกษาปัจจุบัน' },
      { b: 'เรซูเม่ (ไม่บังคับ)', t: 'แนบไฟล์ PDF ได้ ถ้าไม่แนบ ระบบจะสร้างใบสมัครเป็น PDF จากข้อมูลที่กรอกให้' },
    ],
    mood: 'present',
    say: 'ทีละส่วนนะ',
  },
  {
    kind: 'one',
    step: 3,
    title: 'เลือก',
    hl: 'ภาคที่อยากฝึกงาน',
    lead: 'สมัครเสร็จแล้ว ระบบจะพามาที่หน้านี้ทันที',
    phone: { shot: '04-region', top: 520, rings: [{ mark: 'pick', label: 'แตะการ์ดภาคที่ต้องการ', side: 'above' }] },
    tips: [
      { b: 'ดู "คิวว่าง" บนการ์ด', t: 'บอกจำนวนคิวที่ยังจองได้' },
      { b: 'ดูช่วงวันสัมภาษณ์และวันปิดรับจอง', t: 'ของแต่ละภาคได้บนการ์ดเช่นกัน' },
      { b: 'ถ้า HR กำหนดภาคให้คุณแล้ว', t: 'จะเลือกได้เฉพาะภาคนั้นภาคเดียว' },
    ],
    mood: 'browse',
    say: 'ดูบนการ์ดได้เลย',
  },
  {
    kind: 'two',
    step: 4,
    title: 'เลือก',
    hl: 'วันและเวลา',
    lead: 'เลือกวันจากปฏิทิน แล้วเลือกช่วงเวลาที่สะดวก',
    phones: [
      { shot: '05-date', top: 640, rings: [{ mark: 'day', label: 'แตะวันที่สะดวก', side: 'left' }, { mark: 'next', label: 'กด "เลือกเวลา"', side: 'below' }] },
      { shot: '06-time', top: 745, rings: [{ mark: 'slot', label: 'แตะเวลาที่สะดวก', side: 'above' }] },
    ],
    captions: ['① เลือกวัน', '② เลือกเวลา'],
    tips: [
      { b: 'วันที่มีจุดสีเขียว', t: 'แปลว่ายังมีคิวว่าง' },
      { b: 'เวลาที่มีเส้นขีดทับ', t: 'แปลว่าคิวเต็มแล้ว' },
      { b: 'เลือกเวลาแล้ว', t: 'กด "ตรวจสอบการจอง"' },
    ],
  },
  {
    kind: 'one',
    step: 5,
    title: 'ตรวจแล้ว',
    hl: 'ยืนยันการจอง',
    lead: 'กดยืนยันแล้ว คิวนี้จะถูกกันไว้ให้คุณทันที',
    phone: { shot: '07-confirm', top: 800, rings: [{ mark: 'ticket', label: 'ตรวจภาค วัน และเวลา', side: 'above' }, { mark: 'confirm', label: 'กด "ยืนยันการจอง"', side: 'below' }] },
    tips: [
      { b: 'ตรวจภาค วัน และเวลาให้ถูกต้อง', t: 'ถ้ายังไม่ใช่ กด "เปลี่ยนเวลา" เพื่อกลับไปเลือกใหม่' },
      { b: '"คิวของคุณ" เช่น A03', t: 'คือหมายเลขคิวของคุณในวันนั้น' },
      { b: 'มีอะไรอยากแจ้ง HR?', t: 'พิมพ์ไว้ในช่อง "ข้อความถึง HR" ได้ (ไม่บังคับ)' },
    ],
    mood: 'excited',
    say: 'ตรวจก่อนกดนะ',
    suit: true,
  },
  {
    kind: 'one',
    step: 6,
    title: 'วันสัมภาษณ์',
    hl: 'เข้า Google Meet',
    lead: 'สัมภาษณ์ออนไลน์ ลิงก์ห้องอยู่ในหน้ารอสัมภาษณ์',
    phone: { shot: '08-waiting', top: 516, rings: [{ mark: 'meet', label: 'ลิงก์ห้องสัมภาษณ์', side: 'below' }, { mark: 'cancel', label: 'อยากเปลี่ยนวันหรือเวลา', side: 'below-left' }] },
    tips: [
      { b: 'คำเชิญจะส่งไปที่อีเมลด้วย', t: 'กด "เพิ่มลงปฏิทิน" กันลืมได้' },
      { b: 'ทดสอบกล้องและไมค์ก่อนเริ่ม', t: 'ล่วงหน้า 15 นาที และเตรียมผลงานให้พร้อมแชร์หน้าจอ' },
      { b: 'อยากเปลี่ยนวันหรือเวลา?', t: 'กด "ยกเลิกคิว" แล้วจองใหม่ ทำได้จนถึง 24 ชั่วโมงก่อนสัมภาษณ์' },
    ],
    mood: 'happy',
    say: 'เข้าก่อนเวลานะ',
    suit: true,
  },
  {
    kind: 'two',
    step: '★',
    title: 'ดูผลและ',
    hl: 'ข้อมูลของคุณ',
    lead: 'ผลสัมภาษณ์จะขึ้นบนหน้าเว็บทันทีที่ HR ประกาศ',
    phones: [
      { shot: '10-result', top: 520, rings: [] },
      { shot: '09-menu', top: 0, rings: [{ mark: 'pop', label: 'แตะวงกลมชื่อมุมขวาบน', side: 'below' }] },
    ],
    captions: ['ประกาศผล', 'เมนูของคุณ'],
    tips: [
      { b: 'การสมัครของฉัน', t: 'ดูคิว ลิงก์ Meet ผลสัมภาษณ์ และแก้ไขใบสมัคร' },
      { b: 'เลือกภาค', t: 'จองคิวใหม่ ถ้าพลาดนัดหรือรอบนี้ยังไม่ผ่าน' },
      { b: 'เรียนรู้เพิ่มเติม', t: 'คำถามที่พบบ่อยก่อนวันสัมภาษณ์' },
    ],
  },
]

const W = 1080
const H = 1350

function Head({ n }: { n: number }) {
  return (
    <header className="g-top">
      <img src="/comm7-logo.png" alt="COM7" className="g-logo" />
      <span className="g-sub">Careers · คู่มือนักศึกษา</span>
      <span className="g-count">
        {n + 1}/{PAGES.length}
      </span>
    </header>
  )
}

function Foot() {
  return (
    <footer className="g-foot">
      <span className="g-dot" />
      {SITE}
    </footer>
  )
}

function Title({ step, title, hl, lead }: { step: number | string; title: string; hl: string; lead: string }) {
  return (
    <div className="g-title">
      <span className="g-step">{typeof step === 'number' ? `ขั้นที่ ${step}` : 'หลังสัมภาษณ์'}</span>
      <h1>
        {title}{' '}
        <span className="hl">
          <span className="hl-brush" />
          <span className="hl-text">{hl}</span>
        </span>
      </h1>
      <p>{lead}</p>
    </div>
  )
}

/** a phone frame; the screen is `width` px wide, showing the 390 css px page scaled to fit */
function PhoneView({ p, width, height }: { p: Phone; width: number; height: number }) {
  const b = boxes[p.shot] as { height: number; marks: Record<string, Box | null> }
  const k = width / 390
  return (
    <div className="g-phone" style={{ width: width + 24, height: height + 24 }}>
      <div className="g-screen" style={{ width, height }}>
        <img src={`/howto/${p.shot}.webp`} style={{ width, transform: `translateY(${-p.top * k}px)` }} alt="" />
        {p.rings.map((r) => {
          const m = b.marks[r.mark]
          if (!m) return null
          const pad = 6
          const style = { left: m.x * k - pad, top: (m.y - p.top) * k - pad, width: m.w * k + pad * 2, height: m.h * k + pad * 2 }
          return (
            <div key={r.mark} className="g-ring" style={style}>
              {r.label && <span className={`g-tag ${r.side ?? 'below'}`}>{r.label}</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Tips({ tips, row = false }: { tips: Tip[]; row?: boolean }) {
  return (
    <ol className={`g-tips ${row ? 'row' : ''}`}>
      {tips.map((t, i) => (
        <li key={i}>
          <span className="g-n">{i + 1}</span>
          <div>
            <b>{t.b}</b>
            {t.t && <span>{t.t}</span>}
          </div>
        </li>
      ))}
    </ol>
  )
}

function Cover() {
  return (
    <div className="g-cover-body">
      <div className="g-cover-text">
        <span className="g-step">คู่มือนักศึกษา</span>
        <h1>
          นัดสัมภาษณ์ฝึกงาน
          <br />
          <span className="hl">
            <span className="hl-brush" />
            <span className="hl-text">ง่าย ๆ ใน 6 ขั้น</span>
          </span>
        </h1>
        <p>ทำได้ทั้งบนมือถือและคอมพิวเตอร์<br />ทำตามทีละขั้นได้เลย</p>
      </div>
      <div className="g-cover-ill">
        <Illustration mood="wave" say="สวัสดี!" />
      </div>
      <ol className="g-cover-steps">
        {STEPS.map((s, i) => (
          <li key={s}>
            <span className="g-n">{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <div className="g-cover-url">
        <small>เข้าเว็บได้ที่</small>
        <strong>{SITE}</strong>
      </div>
    </div>
  )
}

function PageView({ page, n }: { page: Page; n: number }) {
  return (
    <div className={`g-page g-${page.kind}`} style={{ width: W, height: H }}>
      <Head n={n} />
      {page.kind === 'cover' && <Cover />}
      {page.kind === 'one' && (
        <>
          <Title step={page.step} title={page.title} hl={page.hl} lead={page.lead} />
          <div className="g-body">
            <PhoneView p={page.phone} width={420} height={860} />
            <div className="g-side">
              <Tips tips={page.tips} />
              <div className="g-ill">
                <Illustration mood={page.mood} say={page.say} suit={page.suit} />
              </div>
            </div>
          </div>
        </>
      )}
      {page.kind === 'two' && (
        <>
          <Title step={page.step} title={page.title} hl={page.hl} lead={page.lead} />
          <div className="g-pair">
            {page.phones.map((p, i) => (
              <div key={p.shot} className="g-pair-col">
                <span className="g-cap">{page.captions[i]}</span>
                <PhoneView p={p} width={400} height={700} />
              </div>
            ))}
          </div>
          <Tips tips={page.tips} row />
        </>
      )}
      <Foot />
    </div>
  )
}

const want = Number(new URLSearchParams(location.search).get('page') ?? '0')
document.title = `${PAGES.length}`
createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="always">
    {want > 0 ? (
      <PageView page={PAGES[want - 1]} n={want - 1} />
    ) : (
      <div className="g-all">
        {PAGES.map((p, i) => (
          <PageView key={i} page={p} n={i} />
        ))}
      </div>
    )}
  </MotionConfig>,
)
