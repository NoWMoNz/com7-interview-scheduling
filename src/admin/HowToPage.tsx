import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ADMIN_URL, SHOT_H, SHOT_W, STAFF_SLIDES, shotMarks, type Box, type StaffSlide } from './howtoSlides'

// "วิธีใช้งาน" of the HR area: the interviewer's work, one step per slide. A browser window shows the real page and
// zooms in to the part that matters, then rings it. Same steps as the PNG cards (guide/staff.tsx).

const ease = [0.22, 1, 0.36, 1] as const
/** the window's screen is 16:10, like the screenshots */
const ASPECT = SHOT_W / SHOT_H

/** widen a box to the window's shape around its middle, kept inside the screenshot */
function fit(b: Box): Box {
  let { w, h } = b
  if (w / h < ASPECT) w = h * ASPECT
  else h = w / ASPECT
  w = Math.min(w, SHOT_W)
  h = Math.min(h, SHOT_H)
  const x = Math.max(0, Math.min(b.x + b.w / 2 - w / 2, SHOT_W - w))
  const y = Math.max(0, Math.min(b.y + b.h / 2 - h / 2, SHOT_H - h))
  return { x, y, w, h }
}

/** a little wider than the view: where the camera starts before it moves in */
const wider = (b: Box): Box => fit({ x: b.x - b.w * 0.2, y: b.y - b.h * 0.2, w: b.w * 1.4, h: b.h * 1.4 })

/** the screenshot's transform for a view: scaled from its top left, moved so the view fills the window */
function camera(v: Box) {
  const s = SHOT_W / v.w
  return { scale: s, x: `${(-s * v.x * 100) / SHOT_W}%`, y: `${(-s * v.y * 100) / SHOT_H}%` }
}

type Props = {
  /** the last slide's button */
  onDone: () => void
  /** the step on screen, so the helper (Mascot.tsx) can talk about it */
  onStep: (slide: StaffSlide, index: number) => void
}

export function HowToPage({ onDone, onStep }: Props) {
  const [index, setIndex] = useState(0)
  const [dir, setDir] = useState(1)
  const slide = STAFF_SLIDES[index]
  const last = index === STAFF_SLIDES.length - 1

  useEffect(() => onStep(slide, index), [slide, index, onStep])

  const go = (i: number) => {
    if (i < 0 || i >= STAFF_SLIDES.length || i === index) return
    setDir(i > index ? 1 : -1)
    setIndex(i)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as Element | null)?.closest('input, textarea, select, [role=dialog]')) return
      if (e.key === 'ArrowRight') go(index + 1)
      if (e.key === 'ArrowLeft') go(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // fetch every screenshot once, so the next slide never waits
  useEffect(() => {
    for (const s of STAFF_SLIDES) new Image().src = `/howto-staff/${s.shot}.webp`
  }, [])

  const label = (s: StaffSlide) => (typeof s.step === 'number' ? `ขั้นที่ ${s.step}` : s.step)

  return (
    <section className="adm-page adm-howto" aria-label="วิธีใช้งาน" aria-roledescription="carousel">
      <header className="adm-head">
        <div>
          <h1>วิธีใช้งาน</h1>
          <p className="adm-sub">งานของผู้สัมภาษณ์ทีละขั้น ตั้งแต่เข้าระบบจนบันทึกผล กดลูกศรซ้ายขวาบนคีย์บอร์ดเพื่อเปลี่ยนขั้นได้</p>
        </div>
      </header>

      <div className="adm-howto-top">
        <span className="adm-howto-step">
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.span
              key={index}
              initial={{ opacity: 0, y: 12 * dir }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 * dir }}
              transition={{ duration: 0.28, ease }}
            >
              {label(slide)}
            </motion.span>
          </AnimatePresence>
        </span>
        <ol className="adm-howto-dots">
          {STAFF_SLIDES.map((s, i) => (
            <li key={s.hl}>
              <button
                type="button"
                className={i === index ? 'on' : i < index ? 'done' : ''}
                aria-label={`${label(s)} ${s.title} ${s.hl}`}
                aria-current={i === index ? 'step' : undefined}
                onClick={() => go(i)}
              >
                {i === index && <motion.span layoutId="adm-howto-dot" className="adm-howto-dot-on" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              </button>
            </li>
          ))}
        </ol>
        <span className="adm-howto-count">
          {index + 1}/{STAFF_SLIDES.length}
        </span>
      </div>

      <div className="adm-howto-body">
        <div className="adm-howto-text">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div
              key={index}
              initial={{ opacity: 0, x: 24 * dir }}
              animate={{ opacity: 1, x: 0, transition: { duration: 0.38, ease } }}
              exit={{ opacity: 0, x: -18 * dir, transition: { duration: 0.16 } }}
            >
              <h2>
                {slide.title && `${slide.title} `}
                <span className="adm-howto-hl">{slide.hl}</span>
              </h2>
              <p className="adm-howto-lead">{slide.lead}</p>
              <ol className="adm-howto-tips">
                {slide.tips.map((t, i) => (
                  <motion.li
                    key={t.b}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.12 + i * 0.08, duration: 0.34, ease }}
                  >
                    <motion.span
                      className="adm-howto-n"
                      initial={{ scale: 0.4 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.16 + i * 0.08, type: 'spring', stiffness: 420, damping: 18 }}
                    >
                      {i + 1}
                    </motion.span>
                    <div>
                      <b>{t.b}</b>
                      {t.t && <span>{t.t}</span>}
                    </div>
                  </motion.li>
                ))}
              </ol>
            </motion.div>
          </AnimatePresence>

          {/* stays put from slide to slide */}
          <div className="adm-howto-actions">
            {index > 0 ? (
              <button type="button" className="adm-btn" onClick={() => go(index - 1)}>
                ย้อนกลับ
              </button>
            ) : (
              <span />
            )}
            <motion.button
              type="button"
              className="btn-brand"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => (last ? onDone() : go(index + 1))}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={last ? 'done' : 'next'}
                  className="btn-in"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.16 }}
                >
                  {last ? 'ไปที่คิวสัมภาษณ์' : 'ถัดไป'}
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </div>
        </div>

        <Window slide={slide} index={index} />
      </div>
    </section>
  )
}

/** a browser window on the real page: each slide fades in its screenshot, moves in to the part that matters and rings it */
function Window({ slide, index }: { slide: StaffSlide; index: number }) {
  const view = fit(slide.view)
  const marks = shotMarks(slide.shot)
  const pct = (n: number, of: number) => `${(n / of) * 100}%`

  return (
    <div className="adm-howto-win" aria-hidden>
      <div className="adm-howto-bar">
        <i />
        <i />
        <i />
        <span>{ADMIN_URL}</span>
      </div>
      <div className="adm-howto-screen">
        <AnimatePresence initial={false}>
          <motion.img
            key={slide.shot}
            src={`/howto-staff/${slide.shot}.webp`}
            alt=""
            draggable={false}
            initial={{ opacity: 0, ...camera(wider(view)) }}
            animate={{ opacity: 1, ...camera(view) }}
            exit={{ opacity: 0, transition: { duration: 0.3 } }}
            transition={{ opacity: { duration: 0.35 }, default: { duration: 0.9, ease } }}
          />
        </AnimatePresence>

        <AnimatePresence>
          {slide.rings.map((r, i) => {
            const m = marks[r.mark]
            if (!m) return null
            const pad = 6
            return (
              <motion.div
                key={`${index}-${r.mark}`}
                className="adm-howto-ring"
                style={{
                  left: pct(m.x - pad - view.x, view.w),
                  top: pct(m.y - pad - view.y, view.h),
                  width: pct(m.w + pad * 2, view.w),
                  height: pct(m.h + pad * 2, view.h),
                }}
                initial={{ opacity: 0, scale: 1.2 }}
                animate={{ opacity: 1, scale: 1, transition: { delay: 0.8 + i * 0.25, type: 'spring', stiffness: 320, damping: 20 } }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
              >
                <span className={`adm-howto-tag ${r.side ?? 'below'}`}>{r.label}</span>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </div>
  )
}
