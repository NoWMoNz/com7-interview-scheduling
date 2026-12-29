import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, type TargetAndTransition } from 'framer-motion'
import { Calendar } from './icons'
import { POSE_H, POSE_W, poseUrl, preloadPoses, type Pose } from './poses'

/** How the character feels — driven by which step the candidate is on. */
export type Mood =
  | 'wave' | 'welcome' | 'browse' | 'think' | 'focus' | 'excited' | 'happy' | 'cheer' | 'comfort' | 'hope' | 'oops'
  | 'sleepy' | 'shy' | 'curious' | 'present' | 'contact' | 'study' | 'tip' | 'pick'
  | 'worry' | 'today' | 'relax' | 'thanks' | 'bye' | 'yawn' | 'stretch'

/** she says a line, or thinks of a thing */
type BubbleDef = { text: string; icon?: undefined } | { icon: 'calendar' | 'briefcase'; text?: undefined }

type Act = {
  pose: Pose
  /** none when the picture already says it */
  bubble?: BubbleDef
  /** a little motion that goes with the pose: hop = bounces on the spot, sway = leans side to side, nod = dips */
  move?: 'hop' | 'sway' | 'nod'
}

/** what she does when poked */
const QUIPS: { pose: Pose; text: string }[] = [
  { pose: 'laugh', text: 'ฮิ ๆ ๆ' },
  { pose: 'laugh', text: 'จั๊กจี้!' },
  { pose: 'surprised', text: 'ว้าย!' },
  { pose: 'shy', text: 'อย่าแกล้ง!' },
  { pose: 'heart', text: 'ว่าไงคะ?' },
]

const ACTS: Record<Mood, Act> = {
  // login: a friendly hello
  wave: { pose: 'wave', bubble: { text: 'สวัสดี!' } },
  // register: arms wide, a different hello from the login wave
  welcome: { pose: 'hooray', bubble: { text: 'สมัครเลย!' }, move: 'hop' },
  // the regions page: thumbs up, pick whichever you like
  pick: { pose: 'thumbs', bubble: { text: 'เลือกได้เลย!' }, move: 'nod' },
  // asking before a booking is cancelled
  worry: { pose: 'worried', bubble: { text: 'จะไปแล้วเหรอ…' }, move: 'sway' },
  // the interview is today: it happens online
  today: { pose: 'laptop', bubble: { text: 'วันนี้แล้วนะ!' }, move: 'nod' },
  // interviewed, waiting for the result
  relax: { pose: 'mug', bubble: { text: 'ใจเย็นๆ นะ' } },
  // not this round, looking back at the application
  thanks: { pose: 'bow', bubble: { text: 'ขอบคุณนะคะ' }, move: 'nod' },
  // the end of the guide
  bye: { pose: 'bye', bubble: { text: 'โชคดีนะ!' }, move: 'hop' },
  // about to doze off, and waking up again (the pictures say it)
  yawn: { pose: 'yawn' },
  stretch: { pose: 'stretch', bubble: { text: 'ตื่นแล้ว!' } },
  // about herself: a little shy
  shy: { pose: 'shy', bubble: { text: 'เขินจัง' }, move: 'sway' },
  // pick an event, or where to work: taking it down on her clipboard
  browse: { pose: 'clipboard', bubble: { icon: 'briefcase' } },
  // how to reach them: holding a letter
  contact: { pose: 'mail', bubble: { text: 'ส่งถึงใครดี?' }, move: 'nod' },
  // their studies: behind a book
  study: { pose: 'book', bubble: { text: 'เรียนอะไร?' }, move: 'nod' },
  // the questions page: ready to be asked
  curious: { pose: 'puzzled', bubble: { text: 'มีอะไรสงสัยไหม?' }, move: 'sway' },
  // a hint in the guide
  tip: { pose: 'idea', bubble: { text: 'รู้ไหมว่า…' }, move: 'nod' },
  // "my application": showing the candidate their own page (what she says changes with where they stand)
  present: { pose: 'present', bubble: { text: 'ใบสมัครของคุณ' }, move: 'nod' },
  // pick a day: thinking it over
  think: { pose: 'think', bubble: { icon: 'calendar' }, move: 'sway' },
  // pick a time: the clock is in the picture
  focus: { pose: 'clock', bubble: { text: 'กี่โมงดีนะ?' }, move: 'nod' },
  // confirm: nearly there
  excited: { pose: 'fists', bubble: { text: 'ลุยเลย!' } },
  // booked
  happy: { pose: 'check', bubble: { text: 'เจอกันนะ!' } },
  // result: passed. Confetti, and she jumps
  cheer: { pose: 'confetti', bubble: { text: 'ยินดีด้วย!' } },
  // result: not this round. A quiet hug, no smile
  comfort: { pose: 'hug', bubble: { text: 'ไม่เป็นไรนะ' } },
  // result: still being considered. Rooting for them
  hope: { pose: 'love', bubble: { text: 'ลุ้นนะ!' }, move: 'nod' },
  // left alone for a minute: asleep on a cloud (the z z is in the picture)
  sleepy: { pose: 'sleep' },
  // login failed: a little oops
  oops: { pose: 'surprised', bubble: { text: 'อุ๊ปส์!' } },
}

// Motion targets live outside the component so every render hands framer the same object: an
// animation only restarts when her move really changes. Each one says how to settle as well,
// so leaving a sway or a hop eases back to rest once instead of repeating the way back forever.
// A null first keyframe starts from wherever she is right now, so switching never snaps.
const SETTLE = { type: 'spring', stiffness: 200, damping: 22 } as const
/** always on: she floats and breathes */
const IDLE: TargetAndTransition = {
  y: [0, -4, 0],
  scaleY: [1, 1.012, 1],
  transition: { duration: 4.2, repeat: Infinity, ease: 'easeInOut' },
}
const JUMP_REST: TargetAndTransition = { y: 0, transition: SETTLE }
const JUMP_HOP: TargetAndTransition = { y: [null, -14, 0, -6, 0], transition: { duration: 0.8, repeat: Infinity, repeatDelay: 1.6, ease: 'easeOut' } }
const JUMP_CHEER: TargetAndTransition = { y: [null, -18, 0], transition: { duration: 0.6, repeat: 2, ease: 'easeOut' } }
const LEAN_REST: TargetAndTransition = { rotate: 0, y: 0, transition: SETTLE }
const LEAN_SWAY: TargetAndTransition = {
  rotate: [null, 2.5, 0, -2.5, 0],
  y: 0,
  transition: { rotate: { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }, y: SETTLE },
}
const LEAN_NOD: TargetAndTransition = {
  rotate: 0,
  y: [null, 4, 0, 4, 0],
  transition: { y: { duration: 1.1, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }, rotate: SETTLE },
}

/** a new pose pops in over the old one, which only leaves once it is covered: no empty frame in between */
const POSE_FROM: TargetAndTransition = { opacity: 0, scale: 0.94 }
const POSE_IN: TargetAndTransition = {
  opacity: 1,
  scale: 1,
  transition: { opacity: { duration: 0.16 }, scale: { type: 'spring', stiffness: 420, damping: 17 } },
}
const POSE_OUT: TargetAndTransition = { opacity: 0, transition: { delay: 0.08, duration: 0.14 } }

/** everything turns and breathes from where she sits */
const FOOT = { originX: 0.5, originY: 1 }

// her place in the 400 x 440 picture
const FIG_W = 440
const FIG_H = (FIG_W * POSE_H) / POSE_W
const FIG_X = 200 - FIG_W / 2
const FIG_Y = 422 - FIG_H

// the pencil brown of her outline, for the bubble too
const LINE = '#6B4A3F'
const TEXT = '#4A332C'

/** speech bubble width for a line of Thai text (combining vowels and tone marks take no room) */
const sayWidth = (t: string) => Math.min(290, Math.round(48 + 11.4 * t.replace(/[ัิ-ฺ็-๎]/g, '').length))

function Bubble({ def }: { def: BubbleDef }) {
  const w = def.text ? sayWidth(def.text) : 64
  const x = Math.min(262, 396 - w) // a long line grows to the left so it stays inside the picture
  const y = 44 // just above her hair, clear of what she holds up
  const h = 50
  const r = 25
  // speech bubble = one closed path (no seam) with a small curved tail pointing at her
  const speech =
    `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} Q${x + w} ${y + h} ${x + w - r} ${y + h} ` +
    `H${x + 42} Q${x + 32} ${y + h + 3} ${x + 22} ${y + h + 12} Q${x + 26} ${y + h + 4} ${x + 27} ${y + h} ` +
    `H${x + r} Q${x} ${y + h} ${x} ${y + r} Q${x} ${y} ${x + r} ${y} Z`
  return (
    <motion.g
      initial={{ opacity: 0, y: 14, scale: 0.7 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.8, transition: { duration: 0.15 } }}
      transition={{ type: 'spring', stiffness: 360, damping: 16 }}
    >
      <motion.g animate={{ y: [0, -3, 0] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}>
        {def.text ? (
          <path d={speech} fill="#fff" stroke={LINE} strokeWidth="2.4" strokeLinejoin="round" />
        ) : (
          <>
            <circle cx={x + 8} cy={y + h + 10} r="5" fill="#fff" stroke={LINE} strokeWidth="2.2" />
            <circle cx={x - 3} cy={y + h + 20} r="3" fill="#fff" stroke={LINE} strokeWidth="2" />
            <rect x={x} y={y} width={w} height={h} rx={r} fill="#fff" stroke={LINE} strokeWidth="2.4" />
          </>
        )}

        {def.text && (
          <text x={x + w / 2} y={y + 33} textAnchor="middle" fontFamily="Prompt, sans-serif" fontWeight="500" fontSize="21" fill={TEXT}>
            {def.text}
          </text>
        )}
        {def.icon === 'calendar' && (
          <g fill="none" stroke={TEXT} strokeWidth="2.4" strokeLinecap="round">
            <rect x={x + 20} y={y + 15} width="24" height="22" rx="5" />
            <path d={`M${x + 20} ${y + 23} H${x + 44} M${x + 27} ${y + 11} V${y + 18} M${x + 37} ${y + 11} V${y + 18}`} />
            <circle cx={x + 32} cy={y + 30} r="2.6" fill="#58BA47" stroke="none" />
          </g>
        )}
        {def.icon === 'briefcase' && (
          <g fill="none" stroke={TEXT} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <rect x={x + 18} y={y + 17} width="28" height="20" rx="5" />
            <path d={`M${x + 26} ${y + 17} V${y + 14} Q${x + 26} ${y + 12} ${x + 28} ${y + 12} H${x + 36} Q${x + 38} ${y + 12} ${x + 38} ${y + 14} V${y + 17}`} />
            <path d={`M${x + 18} ${y + 27} H${x + 46}`} />
            <circle cx={x + 32} cy={y + 27} r="2.6" fill="#58BA47" stroke="none" />
          </g>
        )}
      </motion.g>
    </motion.g>
  )
}

/** a mood plus what she says, for steps where one face is not enough (the multi-part forms) */
export type Stage = { mood: Mood; say?: string }

type Props = {
  mood: Mood
  /** replaces the bubble text of the current mood */
  say?: string
  /** shown on the floating card once the candidate picks something */
  pickLabel?: string
  pickSub?: string
}

export function Illustration({ mood, say, pickLabel, pickSub }: Props) {
  // playful overrides: a poke gets a reaction; left alone she yawns, sleeps after a minute, and stretches when woken
  const [poke, setPoke] = useState<(typeof QUIPS)[number] | null>(null)
  const [rest, setRest] = useState<'awake' | 'yawn' | 'sleepy' | 'stretch'>('awake')
  const shown: Mood = rest === 'awake' || mood === 'oops' ? mood : rest
  const act: Act = poke
    ? { pose: poke.pose, bubble: { text: poke.text } }
    : say && shown === mood
      ? { ...ACTS[shown], bubble: { text: say } }
      : ACTS[shown]

  const lastActive = useRef(0)

  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sx = useSpring(mx, { stiffness: 70, damping: 18 })
  const sy = useSpring(my, { stiffness: 70, damping: 18 })
  // she drifts and leans towards the pointer, the mark behind her drifts the other way
  const figX = useTransform(sx, (v) => v * 10)
  const figY = useTransform(sy, (v) => v * 6)
  const figLean = useTransform(sx, (v) => v * 2)
  const sunX = useTransform(sx, (v) => v * -8)
  const sunY = useTransform(sy, (v) => v * -5)

  useEffect(() => preloadPoses(), [])

  useEffect(() => {
    lastActive.current = Date.now()
    const wake = () => {
      lastActive.current = Date.now()
      setRest((r) => (r === 'sleepy' || r === 'stretch' ? 'stretch' : 'awake'))
    }
    const onMove = (e: PointerEvent) => {
      mx.set((e.clientX / window.innerWidth - 0.5) * 2)
      my.set((e.clientY / window.innerHeight - 0.5) * 2)
      wake()
    }
    const doze = window.setInterval(() => {
      const idle = Date.now() - lastActive.current
      if (idle > 60_000) setRest('sleepy')
      else if (idle > 52_000) setRest('yawn')
    }, 2000)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerdown', wake)
    window.addEventListener('keydown', wake)
    return () => {
      window.clearInterval(doze)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', wake)
      window.removeEventListener('keydown', wake)
    }
  }, [mx, my])

  useEffect(() => {
    if (rest !== 'stretch') return
    const id = window.setTimeout(() => setRest('awake'), 1800)
    return () => window.clearTimeout(id)
  }, [rest])

  const tickle = () => {
    const q = QUIPS[Math.floor(Math.random() * QUIPS.length)]
    setPoke(q)
    lastActive.current = Date.now()
    setRest('awake')
    window.setTimeout(() => setPoke((p) => (p === q ? null : p)), 1700)
  }

  return (
    <div className="ill">
      {/* dashed frames, same language as the reference */}
      <motion.span
        className="ill-frame ill-frame-a"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.9, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      />
      <motion.span
        className="ill-frame ill-frame-b"
        initial={{ opacity: 0, x: 30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 1.05, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      />

      <svg viewBox="0 0 400 440" className="ill-svg" role="img" aria-label="ภาพประกอบผู้สมัครฝึกงานที่เปลี่ยนท่าทางตามขั้นตอน">
        {/* the company mark behind her: a rounded green diamond with the 7 cut out of it, redrawn from the COM7 logo */}
        <motion.g style={{ x: sunX, y: sunY }}>
          <motion.g initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 90, damping: 14, delay: 0.2 }}>
            <g transform="translate(200 186) scale(.53) translate(-362 -316)" fill="#58BA47">
              <path d="M210 113 L296 28 Q362 -30 428 28 L512 113 Z" />
              <path d="M205 122 L72 250 Q22 314 72 378 L248 556 L398 242 L205 242 Z" />
              <path d="M584 184 L652 252 Q708 314 652 378 L428 604 Q405 626 376 632 Z" />
            </g>
          </motion.g>
        </motion.g>

        {/* her: the picture itself is never redrawn, only moved. One layer per movement, so they never restart each other */}
        <motion.g
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 80, damping: 16, delay: 0.5 }}
        >
          <motion.g style={{ x: figX, y: figY, rotate: figLean, ...FOOT, cursor: 'pointer' }} onClick={tickle}>
            <motion.g style={FOOT} animate={IDLE}>
              <motion.g animate={poke ? JUMP_REST : mood === 'cheer' ? JUMP_CHEER : act.move === 'hop' ? JUMP_HOP : JUMP_REST}>
                <motion.g style={FOOT} animate={act.move === 'sway' ? LEAN_SWAY : act.move === 'nod' ? LEAN_NOD : LEAN_REST}>
                  <g className={poke ? 'ill-wiggle' : undefined}>
                    <AnimatePresence initial={false}>
                      <motion.image
                        key={act.pose}
                        href={poseUrl(act.pose)}
                        x={FIG_X}
                        y={FIG_Y}
                        width={FIG_W}
                        height={FIG_H}
                        style={FOOT}
                        initial={POSE_FROM}
                        animate={POSE_IN}
                        exit={POSE_OUT}
                      />
                    </AnimatePresence>
                  </g>
                </motion.g>
              </motion.g>
            </motion.g>
          </motion.g>
        </motion.g>

        {/* speech / thought bubble that matches the mood */}
        <AnimatePresence mode="wait">{act.bubble && <Bubble key={poke ? poke.text : shown} def={act.bubble} />}</AnimatePresence>
      </svg>

      {/* live ticket that follows the candidate's choices */}
      <AnimatePresence>
        {pickLabel && (
          <motion.div
            className="ill-ticket"
            initial={{ opacity: 0, y: 30, scale: 0.85, rotate: -6 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: -2 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          >
            <span className="ill-ticket-ico">
              <Calendar width={20} height={20} />
            </span>
            <span className="ill-ticket-text">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.strong
                  key={pickLabel}
                  initial={{ y: 12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -12, opacity: 0 }}
                  transition={{ duration: 0.22 }}
                >
                  {pickLabel}
                </motion.strong>
              </AnimatePresence>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.small
                  key={pickSub ?? 'none'}
                  initial={{ y: 10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -10, opacity: 0 }}
                  transition={{ duration: 0.22 }}
                >
                  {pickSub ?? 'เลือกเวลาต่อได้เลย'}
                </motion.small>
              </AnimatePresence>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
