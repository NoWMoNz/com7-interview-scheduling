// The guide for ต้นสังกัด (interviewers, role "manager" in the HR area): one 1920×1080 card per page. The steps
// are the ones the HR area's "วิธีใช้งาน" page shows (src/admin/howtoSlides.ts). Open /guide/staff.html?page=1 on the
// dev server to see a page; `node guide/render.mjs staff` saves them all as PNG.

import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import '@fontsource/prompt/400.css'
import '@fontsource/prompt/500.css'
import '@fontsource/prompt/600.css'
import '@fontsource/ibm-plex-sans-thai/400.css'
import '@fontsource/ibm-plex-sans-thai/500.css'
import '../src/index.css'
import './guide.css'
import './staff.css'
import { Illustration } from '../src/components/Illustration'
import { ADMIN_URL, SHOT_W, SITE, STAFF_SLIDES, shotMarks, type StaffSlide, type Tip } from '../src/admin/howtoSlides'

type Page = { kind: 'cover' } | ({ kind: 'step' } & StaffSlide)

const STEPS = STAFF_SLIDES.map((s) => (s.title ? `${s.title} ${s.hl}` : s.hl))

const PAGES: Page[] = [{ kind: 'cover' }, ...STAFF_SLIDES.map((s) => ({ kind: 'step' as const, ...s }))]

const W = 1920
const H = 1080
/** the browser window fits in this box: narrower beside a step's notes, wider under a heading on its own */
const BOX = { side: { w: 1120, h: 780 }, full: { w: 1400, h: 690 } }

function Head({ n }: { n: number }) {
  return (
    <header className="g-top">
      <img src="/comm7-logo.png" alt="COM7" className="g-logo" />
      <span className="g-sub">HR · คู่มือต้นสังกัด (ผู้สัมภาษณ์)</span>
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
      {ADMIN_URL}
    </footer>
  )
}

function Browser({ s }: { s: StaffSlide }) {
  const box = s.tips ? BOX.side : BOX.full
  const k = Math.min(box.w / s.crop.w, box.h / s.crop.h)
  const w = Math.round(s.crop.w * k)
  const h = Math.round(s.crop.h * k)
  const marks = shotMarks(s.shot)
  return (
    <div className="s-browser" style={{ width: w }}>
      <div className="s-bar">
        <i />
        <i />
        <i />
        <span className="s-url">{ADMIN_URL}</span>
      </div>
      <div className="s-screen" style={{ width: w, height: h }}>
        <img
          src={`/howto-staff/${s.shot}.webp`}
          style={{ width: SHOT_W * k, transform: `translate(${-s.crop.x * k}px, ${-s.crop.y * k}px)` }}
          alt=""
        />
        {s.rings.map((r) => {
          const m = marks[r.mark]
          if (!m) return null
          const pad = 6
          const style = { left: (m.x - s.crop.x) * k - pad, top: (m.y - s.crop.y) * k - pad, width: m.w * k + pad * 2, height: m.h * k + pad * 2 }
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

function Tips({ tips }: { tips: Tip[] }) {
  return (
    <ol className="g-tips">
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
    <div className="s-cover-body">
      <div className="s-cover-text">
        <span className="g-step">คู่มือต้นสังกัด</span>
        <h1>
          สัมภาษณ์และบันทึกผล
          <br />
          <span className="hl">
            <span className="hl-brush" />
            <span className="hl-text">จบในเว็บเดียว</span>
          </span>
        </h1>
        <p>สำหรับผู้สัมภาษณ์ของแต่ละภาค ทำตาม 6 ขั้นนี้ได้เลย</p>
        <ol className="s-cover-steps">
          {STEPS.map((s, i) => (
            <li key={s}>
              <span className="g-n">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
      </div>
      <div className="s-cover-side">
        <div className="s-cover-ill">
          <Illustration mood="wave" say="สวัสดีค่ะ!" suit />
        </div>
        <div className="g-cover-url">
          <small>เข้าใช้งานได้ที่</small>
          <strong>{SITE}</strong>
          <em>/#/admin</em>
        </div>
      </div>
    </div>
  )
}

function PageView({ page, n }: { page: Page; n: number }) {
  return (
    <div className={`g-page s-page s-${page.kind}`} style={{ width: W, height: H }}>
      <Head n={n} />
      {page.kind === 'cover' && <Cover />}
      {page.kind === 'step' && (
        <div className={`s-body${page.tips ? '' : ' full'}`}>
          <div className="s-side">
            <div className="g-title">
              <span className="g-step">ขั้นที่ {page.step}</span>
              <h1>
                {page.title && `${page.title} `}
                <span className="hl">
                  <span className="hl-brush" />
                  <span className="hl-text">{page.hl}</span>
                </span>
              </h1>
            </div>
            {page.tips && <Tips tips={page.tips} />}
            <div className="s-ill">
              <Illustration mood={page.mood} say={page.say} suit />
            </div>
          </div>
          <div className="s-main">
            <Browser s={page} />
          </div>
        </div>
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
