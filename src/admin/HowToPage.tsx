import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ADMIN_URL, SHOT_H, SHOT_W, STAFF_SLIDES, shotMarks, type Box, type StaffSlide } from './howtoSlides'

// "วิธีใช้งาน" of the HR area: the interviewer's work, read top to bottom. The steps are stations across the top, like
// the day's queue laid flat; under them a browser window shows the real page, zooms in to the part that matters and
// rings it. A step that needs words has them beside the window. Same steps as the PNG cards (guide/staff.tsx).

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

const nameOf = (s: StaffSlide) => (s.title ? `${s.title} ${s.hl}` : s.hl)

type Props = {
  /** the last step's button */
  onDone: () => void
  /** the step on screen, so the helper (Mascot.tsx) can talk about it */
  onStep: (slide: StaffSlide, index: number) => void
}

export function HowToPage({ onDone, onStep }: Props) {
  const [index, setIndex] = useState(0)
  const slide = STAFF_SLIDES[index]
  const last = index === STAFF_SLIDES.length - 1

  useEffect(() => onStep(slide, index), [slide, index, onStep])

  const go = (i: number) => {
    if (i >= 0 && i < STAFF_SLIDES.length) setIndex(i)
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

  // fetch every screenshot once, so the next step never waits
  useEffect(() => {
    for (const s of STAFF_SLIDES) new Image().src = `/howto-staff/${s.shot}.webp`
  }, [])

  return (
    <section className="adm-page adm-howto" aria-label="วิธีใช้งาน">
      <header className="adm-head">
        <div>
          <h1>วิธีใช้งาน</h1>
        </div>
      </header>

      <ol className="adm-howto-line">
        {STAFF_SLIDES.map((s, i) => {
          const on = i === index
          return (
            <li key={s.shot} className={on ? 'on' : i < index ? 'done' : ''}>
              <button type="button" aria-current={on ? 'step' : undefined} aria-label={nameOf(s)} onClick={() => go(i)}>
                <span className="adm-howto-node" aria-hidden>
                  {i < index ? (
                    <svg viewBox="0 0 16 16" width="14" height="14">
                      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    s.step
                  )}
                </span>
                <span className="adm-howto-name">{nameOf(s)}</span>
              </button>
            </li>
          )
        })}
      </ol>
      <p className="adm-howto-now" aria-hidden>
        {nameOf(slide)}
      </p>

      <div className="adm-howto-stage">
        <motion.div className="adm-howto-shot" layout="position" transition={{ duration: 0.34, ease }}>
          <Window slide={slide} index={index} />
        </motion.div>

        {slide.tips && (
          <motion.div className="adm-howto-more" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.34, ease }}>
            <ul className="adm-howto-tips">
              {slide.tips.map((t) => (
                <li key={t.b}>
                  <b>{t.b}</b>
                  {t.t && <span>{t.t}</span>}
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </div>

      <div className="adm-howto-actions">
        <button type="button" className="adm-btn" disabled={index === 0} onClick={() => go(index - 1)}>
          ย้อนกลับ
        </button>
        <button type="button" className="btn-brand" onClick={() => (last ? onDone() : go(index + 1))}>
          {last ? 'ไปที่ตารางสัมภาษณ์' : 'ถัดไป'}
        </button>
      </div>
    </section>
  )
}

/** a browser window on the real page: each step fades in its screenshot, moves in to the part that matters and rings it */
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
