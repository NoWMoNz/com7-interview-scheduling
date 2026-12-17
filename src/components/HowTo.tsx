import { useEffect, useState } from 'react'
import { AnimatePresence, motion, type PanInfo } from 'framer-motion'
import shots from '../guide/shots.json'
import { SLIDES, type Box, type Slide } from '../guide/slides'

// "วิธีใช้งาน": the candidate flow, one step per slide. Each slide shows a phone whose screen scrolls to the part
// of the real page that matters and rings it. The screenshots come from guide/shoot.mjs (public/howto/*.webp) and
// so do the boxes it rings (src/guide/shots.json): run it again after the candidate pages change.

/** the phone screen, in css px of the 390 px wide screenshots */
const SCREEN_W = 390
const SCREEN_H = 720

const ease = [0.22, 1, 0.36, 1] as const

type Props = {
  index: number
  onIndex: (i: number) => void
  onBack: () => void
  /** the last slide's button: start using the site */
  onDone: () => void
  doneLabel: string
}

export function HowTo({ index, onIndex, onBack, onDone, doneLabel }: Props) {
  // which way the slides move: +1 forward, -1 back
  const [dir, setDir] = useState(1)
  const slide = SLIDES[index]
  const last = index === SLIDES.length - 1

  const go = (i: number) => {
    if (i < 0 || i >= SLIDES.length || i === index) return
    setDir(i > index ? 1 : -1)
    onIndex(i)
  }

  // arrow keys step through
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as Element | null)?.closest('input, textarea, select')) return
      if (e.key === 'ArrowRight') go(index + 1)
      if (e.key === 'ArrowLeft') go(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // the screenshots are small: fetch them all once the guide opens, so the next slide never waits
  useEffect(() => {
    for (const s of SLIDES) new Image().src = `/howto/${s.shot}.webp`
  }, [])

  const swipe = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -60 || info.velocity.x < -400) go(index + 1)
    else if (info.offset.x > 60 || info.velocity.x > 400) go(index - 1)
  }

  return (
    <div className="mypage">
      <button type="button" className="back-link" onClick={onBack}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m15 5-7 7 7 7" />
        </svg>
        กลับไปขั้นตอนการจอง
      </button>

      <section className="howto" aria-label="วิธีใช้งาน" aria-roledescription="carousel">
          <div className="howto-top">
            <span className="howto-step">
              <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                <motion.span
                  key={index}
                  custom={dir}
                  initial={{ opacity: 0, y: 12 * dir }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 * dir }}
                  transition={{ duration: 0.28, ease }}
                >
                  ขั้นที่ {index + 1}
                </motion.span>
              </AnimatePresence>
            </span>
            <ol className="howto-dots">
              {SLIDES.map((s, i) => (
                <li key={s.title}>
                  <button
                    type="button"
                    className={i === index ? 'on' : i < index ? 'done' : ''}
                    aria-label={`ขั้นที่ ${i + 1} ${s.title}`}
                    aria-current={i === index ? 'step' : undefined}
                    onClick={() => go(i)}
                  >
                    {i === index && <motion.span layoutId="howto-dot" className="howto-dot-on" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  </button>
                </li>
              ))}
            </ol>
            <span className="howto-count">
              {index + 1}/{SLIDES.length}
            </span>
          </div>

          <motion.div className="howto-body" drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.12} dragSnapToOrigin onDragEnd={swipe}>
            <Phone slide={slide} index={index} />

            <div className="howto-text">
              <AnimatePresence mode="wait" initial={false} custom={dir}>
                <motion.div
                  key={index}
                  custom={dir}
                  initial={{ opacity: 0, x: 24 * dir }}
                  animate={{ opacity: 1, x: 0, transition: { duration: 0.38, ease } }}
                  exit={{ opacity: 0, x: -18 * dir, transition: { duration: 0.16 } }}
                >
                  <ol className="howto-tips">
                    {slide.tips.map((t, i) => (
                      <motion.li
                        key={t.b}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.12 + i * 0.08, duration: 0.34, ease }}
                      >
                        <motion.span
                          className="howto-n"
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

          {/* in the text column, at the foot of the phone: the button stays put from slide to slide */}
          <div className="actions howto-actions">
            {index > 0 ? (
              <button type="button" className="link-btn" onClick={() => go(index - 1)}>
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
                  {last ? doneLabel : 'ถัดไป'}
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </div>
            </div>
          </motion.div>
      </section>
    </div>
  )
}

/** a phone showing the real page: on each slide the screen scrolls to the part that matters, then rings it */
function Phone({ slide, index }: { slide: Slide; index: number }) {
  const data = shots[slide.shot] as { height: number; marks: Record<string, Box | null> }
  // keep the screen on the page: never scroll past its end
  const top = Math.max(0, Math.min(slide.top, data.height - SCREEN_H))

  return (
    <div className="howto-phone" aria-hidden>
      <div className="howto-screen">
        <AnimatePresence initial={false}>
          <motion.div
            key={slide.shot}
            className="howto-page"
            // a percentage y is of the page's own height
            initial={{ opacity: 0, y: `${-(Math.max(0, top - 90) / data.height) * 100}%` }}
            animate={{ opacity: 1, y: `${-(top / data.height) * 100}%` }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
            transition={{ opacity: { duration: 0.3 }, y: { duration: 0.85, ease } }}
          >
            <img src={`/howto/${slide.shot}.webp`} alt="" draggable={false} style={{ aspectRatio: `${SCREEN_W} / ${data.height}` }} />
          </motion.div>
        </AnimatePresence>

        <AnimatePresence>
          {slide.rings.map((r, i) => {
            const m = data.marks[r.mark]
            if (!m) return null
            const pad = 5
            const pct = (n: number, of: number) => `${(n / of) * 100}%`
            return (
              <motion.div
                key={`${index}-${r.mark}`}
                className="howto-ring"
                style={{
                  left: pct(m.x - pad, SCREEN_W),
                  top: pct(m.y - top - pad, SCREEN_H),
                  width: pct(m.w + pad * 2, SCREEN_W),
                  height: pct(m.h + pad * 2, SCREEN_H),
                }}
                initial={{ opacity: 0, scale: 1.25 }}
                animate={{ opacity: 1, scale: 1, transition: { delay: 0.7 + i * 0.25, type: 'spring', stiffness: 320, damping: 20 } }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
              >
                <span className={`howto-tag ${r.side ?? 'below'}`}>{r.label}</span>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </div>
  )
}
