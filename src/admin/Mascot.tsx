import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { AnimatePresence, motion, useAnimationControls, useDragControls, useMotionValue } from 'framer-motion'
import { Chevron } from '../components/icons'
import { BLUSH, CLOUD, HAIR, LIP, MOLE, MOUTH_DARK, NOSE, PRINT, PRINT_GOLD, SKIN_SHADE, STAR, TEE, TEE_EDGE, Accessories, FaceShape, HairBack, HairFront } from '../components/character'
import { LOOK } from '../components/look'
import type { Role, useStore } from '../store'
import { ATTENTION, URGENT, buildInsights, type AdminPage, type GoOpts, type Insight } from './insights'
import './mascot.css'

// A small helper that watches the store and says what matters most. Drag her anywhere, poke her,
// double-click to tickle; click to open the summary.

type Mood = 'idle' | 'alert' | 'happy' | 'lifted' | 'giggle' | 'sleepy'

type Face = {
  browL: string
  browR: string
  mouth: string
  mouthOpen: 'none' | 'o' | 'smile'
  cheeks: number
  eyes: 'open' | 'happy' | 'sleepy'
  eyeScale: number
  tilt: number
}

const FACES: Record<Mood, Face> = {
  idle: { browL: 'M40 44 q9 -5 17 -1', browR: 'M63 43 q9 -4 17 1', mouth: 'M52 70 Q60 76 68 70', mouthOpen: 'none', cheeks: 0.5, eyes: 'open', eyeScale: 1, tilt: 0 },
  alert: { browL: 'M40 41 q9 -7 17 -1', browR: 'M63 40 q9 -6 17 1', mouth: 'M56 72 Q60 70 64 72', mouthOpen: 'o', cheeks: 0, eyes: 'open', eyeScale: 1.2, tilt: -2 },
  happy: { browL: 'M40 43 q9 -6 17 -1', browR: 'M63 42 q9 -5 17 1', mouth: 'M50 68 Q60 80 70 68', mouthOpen: 'none', cheeks: 1, eyes: 'happy', eyeScale: 1, tilt: 4 },
  lifted: { browL: 'M40 40 q9 -7 17 0', browR: 'M63 40 q9 -7 17 0', mouth: 'M56 72 Q60 70 64 72', mouthOpen: 'o', cheeks: 0.2, eyes: 'open', eyeScale: 1.35, tilt: -8 },
  giggle: { browL: 'M40 43 q9 -6 17 -1', browR: 'M63 42 q9 -5 17 1', mouth: 'M50 68 Q60 80 70 68', mouthOpen: 'smile', cheeks: 1, eyes: 'happy', eyeScale: 1, tilt: 6 },
  sleepy: { browL: 'M40 46 q9 -2 17 0', browR: 'M63 46 q9 -2 17 0', mouth: 'M56 72 Q60 74 64 72', mouthOpen: 'none', cheeks: 0.3, eyes: 'sleepy', eyeScale: 1, tilt: 7 },
}

const TICKLE = ['จั๊กจี้นะคะ!', 'ฮิ ๆ ๆ', 'ว้าย!', 'อย่าแกล้งสิคะ', 'หัวเราะจนผมยุ่งหมดแล้ว']
const DROPS = ['ถึงแล้วค่ะ', 'ตรงนี้สบายดี', 'วางตรงนี้นะ', 'ที่ใหม่ ชอบเลย']
const POKE_WHILE_OPEN = ['ว่าไงคะ', 'ยังอยู่นะคะ']

const INK = '#22252B'
const KEY = 'comm7.admin.mascot'

type Saved = { x: number; y: number; hint: boolean }

function load(): Saved {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Partial<Saved>
    return { x: Number(raw.x) || 0, y: Number(raw.y) || 0, hint: !!raw.hint }
  } catch {
    return { x: 0, y: 0, hint: false }
  }
}

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]

/** a line she keeps saying while a page wants her to (the how-to page, one per step) */
export type Coach = { id: string; text: string; face?: 'happy' | 'alert'; wave?: boolean }

type Props = {
  store: ReturnType<typeof useStore>
  role: Role
  onGo: (page: AdminPage, opts?: GoOpts) => void
  coach?: Coach | null
}

export function Mascot({ store, role, onGo, coach = null }: Props) {
  const [initial] = useState(load)
  const saved = useRef(initial)
  const x = useMotionValue(initial.x)
  const y = useMotionValue(initial.y)
  const controls = useDragControls()
  const body = useAnimationControls()
  const boundsRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const dragged = useRef(false)
  const lastActive = useRef(0)

  const [open, setOpen] = useState(false)
  const [side, setSide] = useState({ h: 'left' as 'left' | 'right', v: 'up' as 'up' | 'down' })
  const [lifted, setLifted] = useState(false)
  const [giggling, setGiggling] = useState(false)
  const [happy, setHappy] = useState(false)
  const [sleepy, setSleepy] = useState(false)
  const [quip, setQuip] = useState<string | null>(null)
  const [hint, setHint] = useState(initial.hint)
  const [look, setLook] = useState({ x: 0, y: 0 })
  const [now, setNow] = useState(() => Date.now())

  // refresh the summary now and then (an interview starting or ending changes what matters)
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const items = useMemo(() => buildInsights(store, role, now), [store, role, now])
  const top = items[0]
  const rest = items.slice(1, 4).filter((i) => i.tone !== 'ok')
  const attention = items.filter((i) => i.weight >= ATTENTION).length
  const urgent = top.weight >= URGENT

  // while she coaches she stays awake and wears the step's face
  const mood: Mood = lifted
    ? 'lifted'
    : giggling
      ? 'giggle'
      : happy
        ? 'happy'
        : coach
          ? (coach.face ?? 'idle')
          : sleepy
            ? 'sleepy'
            : urgent
              ? 'alert'
              : 'idle'
  const f = FACES[mood]

  const wake = useCallback(() => {
    lastActive.current = Date.now()
    setSleepy(false)
  }, [])

  const say = useCallback((text: string, ms = 2200) => {
    setQuip(text)
    window.setTimeout(() => setQuip((q) => (q === text ? null : q)), ms)
  }, [])

  const save = useCallback(
    (patch: Partial<Saved> = {}) => {
      saved.current = { ...saved.current, x: x.get(), y: y.get(), ...patch }
      try {
        window.localStorage.setItem(KEY, JSON.stringify(saved.current))
      } catch {
        /* private mode: she just forgets where she was */
      }
    },
    [x, y],
  )

  // eyes follow the pointer; she dozes off after a while without it
  useEffect(() => {
    let raf = 0
    lastActive.current = Date.now()
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = rootRef.current?.getBoundingClientRect()
        if (!r) return
        const dx = e.clientX - (r.left + r.width / 2)
        const dy = e.clientY - (r.top + r.height * 0.5)
        const d = Math.hypot(dx, dy) || 1
        const k = Math.min(1, d / 200)
        const reach = LOOK.glasses ? 0.5 : 1 // behind the frames the eyes travel less, so the lashes never hit the rim
        setLook({ x: (dx / d) * 3.4 * k * reach, y: (dy / d) * 2.6 * k * reach })
        wake()
      })
    }
    const doze = window.setInterval(() => {
      if (Date.now() - lastActive.current > 90_000) setSleepy(true)
    }, 5000)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('keydown', wake)
    return () => {
      cancelAnimationFrame(raf)
      window.clearInterval(doze)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('keydown', wake)
    }
  }, [wake])

  // never leave her off-screen (a smaller window, or a position saved on a bigger one)
  useEffect(() => {
    const fit = () => {
      const r = rootRef.current?.getBoundingClientRect()
      if (!r) return
      let nx = x.get()
      let ny = y.get()
      if (r.left < 0) nx -= r.left
      if (r.right > window.innerWidth) nx -= r.right - window.innerWidth
      if (r.top < 0) ny -= r.top
      if (r.bottom > window.innerHeight) ny -= r.bottom - window.innerHeight
      if (nx !== x.get() || ny !== y.get()) {
        x.set(nx)
        y.set(ny)
      }
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [x, y])

  // a new step to coach: a little hop (a wave when the step is about her), eyes up towards the page,
  // and the bubble opens towards the middle of the screen
  const coachId = coach?.id
  const coachWave = !!coach?.wave
  const aim = useCallback(() => {
    const r = rootRef.current?.getBoundingClientRect()
    if (!r) return
    const h = r.left + r.width / 2 > window.innerWidth / 2 ? 'left' : 'right'
    const v = r.top + r.height / 2 > window.innerHeight / 2 ? 'up' : 'down'
    setSide({ h, v })
    setLook({ x: h === 'left' ? -3 : 3, y: v === 'up' ? -2.2 : 2.2 })
  }, [])
  const coached = useRef(false)
  useEffect(() => {
    if (!coachId) {
      // the guide is closed: send them off to try it
      if (coached.current) say('ลองใช้งานได้เลยค่ะ!', 2400)
      coached.current = false
      return
    }
    coached.current = true
    aim()
    void body.start(
      coachWave
        ? { rotate: [0, -12, 10, -8, 6, 0], y: [0, -12, 0, -6, 0], transition: { duration: 0.9 } }
        : { y: [0, -10, 0], scaleY: [1, 1.04, 1], transition: { duration: 0.45, ease: 'easeOut' } },
    )
  }, [coachId, coachWave, body, aim, say])

  // close the summary on outside click or Escape
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !e.composedPath().includes(rootRef.current)) setOpen(false)
    }
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const toggle = () => {
    wake()
    if (dragged.current) {
      dragged.current = false
      return
    }
    if (!open) {
      // the card opens towards the middle of the screen
      const r = rootRef.current?.getBoundingClientRect()
      if (r) setSide({ h: r.left + r.width / 2 > window.innerWidth / 2 ? 'left' : 'right', v: r.top + r.height / 2 > window.innerHeight / 2 ? 'up' : 'down' })
    } else {
      say(pick(POKE_WHILE_OPEN), 1400)
    }
    setOpen((o) => !o)
  }

  const tickle = () => {
    wake()
    setGiggling(true)
    say(pick(TICKLE))
    void body.start({ rotate: [0, -10, 9, -6, 4, 0], y: [0, -10, 0, -5, 0], transition: { duration: 0.6 } })
    window.setTimeout(() => setGiggling(false), 1500)
  }

  const nudge = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 80 : 24
    const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    const v = d[e.key]
    if (!v) return
    e.preventDefault()
    x.set(x.get() + v[0])
    y.set(y.get() + v[1])
    window.requestAnimationFrame(() => {
      const r = rootRef.current?.getBoundingClientRect()
      if (r) {
        if (r.left < 0) x.set(x.get() - r.left)
        if (r.right > window.innerWidth) x.set(x.get() - (r.right - window.innerWidth))
        if (r.top < 0) y.set(y.get() - r.top)
        if (r.bottom > window.innerHeight) y.set(y.get() - (r.bottom - window.innerHeight))
      }
      save()
    })
  }

  const go = (i: Insight) => {
    if (!i.page) return
    setOpen(false)
    onGo(i.page, { day: i.day, spot: i.spot })
    setHappy(true)
    window.setTimeout(() => setHappy(false), 1300)
  }

  const label = open ? 'ปิดสรุปของผู้ช่วย' : attention > 0 ? `เปิดสรุปของผู้ช่วย มี ${attention} เรื่องที่ควรดู` : 'เปิดสรุปของผู้ช่วย'

  return (
    <>
      <div className="mascot-bounds" ref={boundsRef} aria-hidden />
      <motion.div
        ref={rootRef}
        className={`mascot ${lifted ? 'lifted' : ''} ${open ? 'open' : ''} v-${side.v} h-${side.h}`}
        style={{ x, y }}
        drag
        dragControls={controls}
        dragListener={false}
        dragConstraints={boundsRef}
        dragElastic={0.04}
        dragMomentum={false}
        onDragStart={() => {
          dragged.current = true
          setLifted(true)
          setOpen(false)
          wake()
        }}
        onDragEnd={() => {
          setLifted(false)
          setHappy(true)
          window.setTimeout(() => setHappy(false), 1400)
          say(pick(DROPS), 1800)
          void body.start({ scaleY: [1, 0.82, 1.06, 1], scaleX: [1, 1.1, 0.97, 1], transition: { duration: 0.45 } })
          if (coachId) aim() // the line opens towards the middle again from where she landed
          if (!saved.current.hint) setHint(true)
          save({ hint: true })
          // a click right after a drag must not count as a tap
          window.setTimeout(() => (dragged.current = false), 0)
        }}
      >
        {/* the coaching line: stays up while the page wants it, a passing quip takes its place for a moment */}
        <div className="mascot-coach-slot" aria-live="polite">
          <AnimatePresence mode="wait">
            {coach && !open && !quip && (
              <motion.p
                key={coach.id}
                className="mascot-coach"
                initial={{ opacity: 0, y: side.v === 'up' ? 10 : -10, scale: 0.88 }}
                animate={{ opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 380, damping: 24, delay: 0.15 } }}
                exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.12 } }}
              >
                {coach.text}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {quip && !open && (
            <motion.p
              key={quip}
              className="mascot-quip"
              initial={{ opacity: 0, y: 8, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ type: 'spring', stiffness: 400, damping: 22 }}
            >
              {quip}
            </motion.p>
          )}
        </AnimatePresence>

        <motion.div className="mascot-body" animate={body} style={{ transformOrigin: '50% 100%' }}>
          <button
            type="button"
            className="mascot-hit"
            aria-label={label}
            aria-expanded={open}
            onPointerDown={(e) => controls.start(e)}
            onClick={toggle}
            onDoubleClick={tickle}
            onKeyDown={nudge}
          >
            <Portrait f={f} look={look} sleepy={mood === 'sleepy'} />
          </button>
          {attention > 0 && !open && (
            <span className="mascot-badge" aria-hidden>
              {attention}
            </span>
          )}
        </motion.div>

        <AnimatePresence>
          {open && (
            <motion.div
              className="mascot-card"
              role="dialog"
              aria-label="สรุปสิ่งสำคัญจากผู้ช่วย"
              initial={{ opacity: 0, scale: 0.9, y: side.v === 'up' ? 10 : -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.12 } }}
              transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            >
              <div className={`mascot-top tone-${top.tone}`}>
                <span className="mascot-tag">{top.label}</span>
                <strong>{top.title}</strong>
                {top.detail && <span className="mascot-detail">{top.detail}</span>}
                {top.page && (
                  <button type="button" className="mascot-go" onClick={() => go(top)}>
                    {top.cta}
                    <Chevron width={16} height={16} />
                  </button>
                )}
              </div>

              {rest.length > 0 && (
                <ul className="mascot-rest">
                  {rest.map((i) => (
                    <li key={i.id}>
                      <button type="button" onClick={() => go(i)}>
                        <i className={`dot tone-${i.tone}`} aria-hidden />
                        <span>
                          {i.title}
                          <small>{i.label}</small>
                        </span>
                        <Chevron width={16} height={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {!hint && <p className="mascot-hint">ลากตัวฉันไปวางที่อื่นได้นะคะ ดับเบิลคลิกก็มีอะไรให้เล่น</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </>
  )
}

/** the same character as the applicant page, bust only, on a brand-green disc */
function Portrait({ f, look, sleepy }: { f: Face; look: { x: number; y: number }; sleepy: boolean }) {
  const spring = { type: 'spring', stiffness: 220, damping: 18 } as const
  return (
    <svg viewBox="0 0 120 120" className="mascot-svg" aria-hidden>
      <defs>
        <clipPath id="m-disc">
          <circle cx="60" cy="70" r="50" />
        </clipPath>
      </defs>

      <circle cx="60" cy="70" r="50" fill="#58BA47" stroke="#fff" strokeWidth="4" />

      {/* white tee with the pink print */}
      <g clipPath="url(#m-disc)">
        <path d="M8 120 C10 100 30 92 60 90 C90 92 110 100 112 120 Z" fill={TEE} />
        <g fill={PRINT}>
          <path transform="translate(34 111) rotate(-14)" d={STAR} />
          <path transform="translate(87 107) rotate(12) scale(.8)" d={STAR} fill={PRINT_GOLD} />
          <path transform="translate(59.500 113.500)" d={CLOUD} />
        </g>
      </g>
      <rect x="52" y="76" width="16" height="17" rx="4" fill={SKIN_SHADE} />
      <path d="M48 92 Q60 107 72 92 Z" fill={SKIN_SHADE} />
      <path d="M47.500 92.500 Q60 108 72.500 92.500" fill="none" stroke={TEE_EDGE} strokeWidth="1.600" strokeLinecap="round" />

      <g style={{ transform: `rotate(${f.tilt}deg)`, transformOrigin: '60px 88px', transformBox: 'view-box', transition: 'transform .3s cubic-bezier(.22,1,.36,1)' }}>
        <HairBack />

        {/* face */}
        <FaceShape />

        <motion.path fill="none" stroke={HAIR} strokeWidth="1.300" strokeLinecap="round" initial={false} animate={{ d: f.browL }} transition={spring} />
        <motion.path fill="none" stroke={HAIR} strokeWidth="1.300" strokeLinecap="round" initial={false} animate={{ d: f.browR }} transition={spring} />

        {/* eyes follow the pointer; blink is a CSS loop */}
        <g style={{ transform: `translate(${look.x}px, ${look.y}px)`, transition: 'transform .12s linear', opacity: f.eyes === 'open' ? 1 : 0 }}>
          <g className="m-blink">
            {[49, 71].map((cx) => (
              <g key={cx} style={{ transform: `scale(${f.eyeScale})`, transformOrigin: `${cx}px 55px`, transition: 'transform .2s' }}>
                <ellipse cx={cx} cy="55" rx="3.200" ry="3.800" fill={HAIR} />
                <circle cx={cx + 1.200} cy="53.600" r="1.200" fill="#fff" />
                <circle cx={cx - 1.100} cy="56.700" r=".6" fill="#fff" opacity=".8" />
                <path d={`M${cx - 3.400} 53.200 Q${cx} 48.800 ${cx + 3.400} 53.200`} fill="none" stroke={HAIR} strokeWidth="1.100" strokeLinecap="round" />
                <path d={cx < 60 ? `M${cx - 3.400} 53.200 Q${cx - 4.800} 52.900 ${cx - 5.700} 50.800` : `M${cx + 3.400} 53.200 Q${cx + 4.800} 52.900 ${cx + 5.700} 50.800`} fill="none" stroke={HAIR} strokeWidth=".9" strokeLinecap="round" />
              </g>
            ))}
          </g>
        </g>
        <g fill="none" stroke={HAIR} strokeWidth="2" strokeLinecap="round" style={{ opacity: f.eyes === 'happy' ? 1 : 0, transition: 'opacity .15s' }}>
          <path d="M43 57 q6 -8 12 0" />
          <path d="M65 57 q6 -8 12 0" />
        </g>
        <g fill="none" stroke={HAIR} strokeWidth="2" strokeLinecap="round" style={{ opacity: f.eyes === 'sleepy' ? 1 : 0, transition: 'opacity .15s' }}>
          <path d="M43 55 q6 4 12 0" />
          <path d="M65 55 q6 4 12 0" />
        </g>

        <path d="M60 61 q-1.500 3 .8 3.800" stroke={NOSE} strokeWidth="1.100" strokeLinecap="round" fill="none" />
        <g style={{ opacity: f.cheeks, transition: 'opacity .3s' }}>
          <circle cx="41.500" cy="65.500" r="4.600" fill={BLUSH} opacity=".4" />
          <circle cx="78.500" cy="65.500" r="4.600" fill={BLUSH} opacity=".4" />
        </g>
        <circle cx="46" cy="67.500" r=".95" fill={MOLE} />
        <circle cx="43.500" cy="60.500" r=".65" fill={MOLE} />

        <motion.path fill="none" stroke={LIP} strokeWidth="2" strokeLinecap="round" initial={false} animate={{ d: f.mouth, opacity: f.mouthOpen === 'none' ? 1 : 0 }} transition={spring} />
        <g style={{ opacity: f.mouthOpen === 'o' ? 1 : 0, transition: 'opacity .15s' }}>
          <ellipse cx="60" cy="72" rx="3.600" ry="4.600" fill={MOUTH_DARK} />
        </g>
        <g style={{ opacity: f.mouthOpen === 'smile' ? 1 : 0, transition: 'opacity .15s' }}>
          <path d="M51 68 Q60 82 69 68 Q60 73 51 68Z" fill={MOUTH_DARK} />
          <path d="M56 75.500 Q60 80 64 75.500 Q60 73.500 56 75.500Z" fill={BLUSH} />
        </g>

        {/* curtain bangs last, so they fall over the brows and cheeks */}
        <HairFront />
        <Accessories />
      </g>

      {sleepy && (
        <g className="m-zz" fill={INK} fontFamily="Prompt, sans-serif" fontWeight="600">
          <text x="92" y="30" fontSize="13">z</text>
          <text x="101" y="20" fontSize="10">z</text>
        </g>
      )}
    </svg>
  )
}
