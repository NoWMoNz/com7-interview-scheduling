import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, type TargetAndTransition } from 'framer-motion'
import { Calendar } from './icons'
import { BLAZER, BLAZER_EDGE, BLAZER_LAPEL, BLUSH, CLOUD, HAIR, HAIR_TO_ILLUSTRATION, LIP, MOLE, MOUTH_DARK, NOSE, PRINT, PRINT_GOLD, SKIN_SHADE, STAR, TEE, TEE_EDGE, Accessories, FaceShape, HairBack, HairFront } from './character'
import { LOOK } from './look'

/** How the character feels — driven by which step the candidate is on. */
export type Mood = 'wave' | 'welcome' | 'browse' | 'think' | 'focus' | 'excited' | 'happy' | 'cheer' | 'comfort' | 'hope' | 'oops' | 'giggle' | 'sleepy' | 'shy' | 'curious' | 'present'

type BubbleDef = { kind: 'speech' | 'thought'; w: number; text?: string; icon?: 'calendar' | 'clock' | 'briefcase' }

type Face = {
  browL: string
  browR: string
  mouth: string
  open: boolean
  cheeks: number
  look: [number, number]
  eyeScale: number
  closed: boolean
  tilt: number
  sweat: boolean
  /** closed eyes drawn as drooping lids instead of the happy ^ ^ */
  sleepy?: boolean
  bubble: BubbleDef
  /** a little motion that goes with the face: hop = bounces on the spot, sway = head tilts side to side, nod = head dips */
  move?: 'hop' | 'sway' | 'nod'
}

/** what she says when poked (bubble width fits the text) */
const QUIPS = [
  { text: 'ฮิ ๆ ๆ', w: 100 },
  { text: 'จั๊กจี้!', w: 100 },
  { text: 'ว้าย!', w: 84 },
  { text: 'อย่าแกล้ง!', w: 120 },
  { text: 'ว่าไงคะ?', w: 112 },
]

const FACES: Record<Mood, Face> = {
  // login: a friendly hello
  wave: {
    browL: 'M165 182 q14 -8 27 -2',
    browR: 'M209 181 q14 -8 27 2',
    mouth: 'M186 241 Q201 254 216 241',
    open: false, cheeks: 0.5, look: [0, 0], eyeScale: 1, closed: false, tilt: 4, sweat: false,
    bubble: { kind: 'speech', w: 100, text: 'สวัสดี!' },
  },
  // register: bright and encouraging, a different hello from the login wave
  welcome: {
    browL: 'M165 178 q14 -10 27 -3',
    browR: 'M209 177 q14 -10 27 3',
    mouth: 'M186 241 Q201 254 216 241',
    open: true, cheeks: 1, look: [0, -1], eyeScale: 1.15, closed: false, tilt: 6, sweat: false,
    bubble: { kind: 'speech', w: 116, text: 'สมัครเลย!' },
    move: 'hop',
  },
  // about herself: a little shy, glancing down and away, head swaying
  shy: {
    browL: 'M165 184 q14 -8 27 0',
    browR: 'M209 184 q14 -8 27 0',
    mouth: 'M190 243 Q201 250 212 243',
    open: false, cheeks: 1, look: [-4, 5], eyeScale: 1.05, closed: false, tilt: -7, sweat: false,
    bubble: { kind: 'speech', w: 100, text: 'เขินจัง' },
    move: 'sway',
  },
  // pick an event: scanning the cards, curious
  browse: {
    browL: 'M165 179 q14 -10 27 -2',
    browR: 'M209 178 q14 -10 27 2',
    mouth: 'M188 243 Q201 252 214 243',
    open: false, cheeks: 0.3, look: [-5, -3], eyeScale: 1.1, closed: false, tilt: 3, sweat: false,
    bubble: { kind: 'thought', w: 64, icon: 'briefcase' },
  },
  // the questions page: head tilted, one brow raised, a small smile, ready to be asked
  curious: {
    browL: 'M165 183 q14 -6 27 -2',
    browR: 'M209 171 q14 -13 27 5',
    mouth: 'M190 244 Q201 251 213 241',
    open: false, cheeks: 0.35, look: [5, -4], eyeScale: 1.1, closed: false, tilt: -7, sweat: false,
    bubble: { kind: 'speech', w: 164, text: 'มีอะไรสงสัยไหม?' },
    move: 'sway',
  },
  // "my application": showing the candidate their own page. Eyes on the card on her left, a warm closed-lip smile, a slow nod.
  // (what she says changes with where they stand; the face stays hers alone, so this page never looks like the booking steps)
  present: {
    browL: 'M165 181 q14 -7 27 -1',
    browR: 'M209 180 q14 -7 27 1',
    mouth: 'M187 242 Q201 252 215 242',
    open: false, cheeks: 0.7, look: [-7, 1], eyeScale: 1.05, closed: false, tilt: 4, sweat: false,
    bubble: { kind: 'speech', w: 140, text: 'ใบสมัครของคุณ' },
    move: 'nod',
  },
  // pick a day: thinking it over
  think: {
    browL: 'M165 186 q14 -4 27 -3',
    browR: 'M209 176 q14 -12 27 3',
    mouth: 'M192 246 Q203 244 212 240',
    open: false, cheeks: 0, look: [6, -6], eyeScale: 1, closed: false, tilt: -6, sweat: false,
    bubble: { kind: 'thought', w: 64, icon: 'calendar' },
    move: 'sway',
  },
  // pick a time: concentrating on the slots on her left
  focus: {
    browL: 'M165 180 q14 -9 27 -1',
    browR: 'M209 179 q14 -9 27 1',
    mouth: 'M193 245 Q201 247 209 245',
    open: false, cheeks: 0, look: [-7, 3], eyeScale: 1, closed: false, tilt: -3, sweat: false,
    bubble: { kind: 'thought', w: 64, icon: 'clock' },
    move: 'nod',
  },
  // confirm: excited, nearly there
  excited: {
    browL: 'M165 176 q14 -11 27 -2',
    browR: 'M209 175 q14 -11 27 2',
    mouth: 'M186 241 Q201 254 216 241',
    open: true, cheeks: 1, look: [-4, 0], eyeScale: 1.3, closed: false, tilt: 3, sweat: false,
    bubble: { kind: 'speech', w: 100, text: 'ลุยเลย!' },
  },
  // booked: happy, eyes closed
  happy: {
    browL: 'M165 183 q14 -8 27 -1',
    browR: 'M209 182 q14 -8 27 1',
    mouth: 'M184 240 Q201 260 218 240',
    open: false, cheeks: 1, look: [0, 0], eyeScale: 1, closed: true, tilt: 0, sweat: false,
    bubble: { kind: 'speech', w: 116, text: 'เจอกันนะ!' },
  },
  // result: passed. Eyes shut in a big grin, brows up, hopping and throwing sparkles
  cheer: {
    browL: 'M165 174 q14 -12 27 -3',
    browR: 'M209 173 q14 -12 27 3',
    mouth: 'M186 241 Q201 254 216 241',
    open: true, cheeks: 1, look: [0, -1], eyeScale: 1, closed: true, tilt: 5, sweat: false,
    bubble: { kind: 'speech', w: 124, text: 'ยินดีด้วย!' },
  },
  // result: not this round. She feels it with them: eyes down, brows pulled up in the middle, a small downturned mouth, no smile
  comfort: {
    browL: 'M165 187 q14 -4 27 -14',
    browR: 'M209 173 q14 1 27 14',
    mouth: 'M190 247 Q201 242 212 247',
    open: false, cheeks: 0.25, look: [0, 3], eyeScale: 1, closed: false, tilt: -6, sweat: false,
    bubble: { kind: 'speech', w: 132, text: 'ไม่เป็นไรนะ' },
  },
  // result: still being considered. Eyes up and wide, rooting for them
  hope: {
    browL: 'M165 180 q14 -8 27 -1',
    browR: 'M209 179 q14 -8 27 1',
    mouth: 'M190 245 Q201 249 212 245',
    open: false, cheeks: 0.4, look: [5, -6], eyeScale: 1.15, closed: false, tilt: 3, sweat: false,
    bubble: { kind: 'speech', w: 104, text: 'ลุ้นนะ!' },
    move: 'nod',
  },
  // poked: giggling, eyes squeezed shut (the bubble text is picked per poke)
  giggle: {
    browL: 'M165 183 q14 -8 27 -1',
    browR: 'M209 182 q14 -8 27 1',
    mouth: 'M184 240 Q201 260 218 240',
    open: true, cheeks: 1, look: [0, 0], eyeScale: 1, closed: true, tilt: 6, sweat: false,
    bubble: { kind: 'speech', w: 100, text: 'ฮิ ๆ ๆ' },
  },
  // left alone for a minute: dozing off
  sleepy: {
    browL: 'M165 190 q14 -2 27 0',
    browR: 'M209 190 q14 -2 27 0',
    mouth: 'M192 247 Q201 250 210 247',
    open: false, cheeks: 0.4, look: [0, 2], eyeScale: 1, closed: true, sleepy: true, tilt: 8, sweat: false,
    bubble: { kind: 'thought', w: 84, text: 'z z Z' },
  },
  // login failed: a little oops
  oops: {
    browL: 'M165 187 q14 -2 27 -10',
    browR: 'M209 177 q14 -2 27 10',
    mouth: 'M188 247 Q201 238 214 247',
    open: false, cheeks: 0, look: [0, 3], eyeScale: 1, closed: false, tilt: -4, sweat: true,
    bubble: { kind: 'speech', w: 100, text: 'อุ๊ปส์!' },
  },
}

// Motion targets live outside the component so every render hands framer the same object: an
// animation only restarts when her move really changes. Each one says how to settle as well,
// so leaving a sway or a hop eases back to rest once instead of repeating the way back forever.
// A null first keyframe starts from wherever she is right now, so switching never snaps.
const SETTLE = { type: 'spring', stiffness: 200, damping: 22 } as const
const FLOAT: TargetAndTransition = { y: [0, -4, 0], transition: { duration: 4.2, repeat: Infinity, ease: 'easeInOut' } }
const JUMP_REST: TargetAndTransition = { y: 0, transition: SETTLE }
const JUMP_HOP: TargetAndTransition = { y: [null, -14, 0, -6, 0], transition: { duration: 0.8, repeat: Infinity, repeatDelay: 1.6, ease: 'easeOut' } }
const JUMP_CHEER: TargetAndTransition = { y: [null, -18, 0], transition: { duration: 0.6, repeat: 2, ease: 'easeOut' } }
const HEAD_REST: TargetAndTransition = { rotate: 0, y: 0, transition: SETTLE }
const HEAD_SWAY: TargetAndTransition = {
  rotate: [null, 5, 0, -5, 0],
  y: 0,
  transition: { rotate: { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }, y: SETTLE },
}
const HEAD_NOD: TargetAndTransition = {
  rotate: 0,
  y: [null, 4, 0, 4, 0],
  transition: { y: { duration: 1.1, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }, rotate: SETTLE },
}

/** the stars printed on her tee: [x, y, scale, colour] */
const STARS: [number, number, number, string][] = [
  [132, 372, 1.5, PRINT], [272, 368, 1.2, PRINT_GOLD], [116, 400, 1.1, PRINT_GOLD],
  [160, 418, 1.0, PRINT_GOLD], [246, 420, 1.6, PRINT], [288, 402, 1.1, PRINT],
]

const INK = '#22252B'

// sparkle spots: [x, y, delay] (kept clear of the bubble at the top right)
const SPARKLES_HAPPY: [number, number, number][] = [[78, 96, 0], [338, 214, 0.24], [62, 236, 0.36]]
const SPARKLES_CHEER: [number, number, number][] = [[78, 96, 0], [338, 214, 0.24], [62, 236, 0.36], [330, 120, 0.12], [62, 322, 0.5], [352, 296, 0.2]]

function Bubble({ def }: { def: BubbleDef }) {
  const w = def.w
  const x = Math.min(262, 396 - w) // a long line grows to the left so it stays inside the picture
  const y = 22
  const h = 46
  const r = 18
  // speech bubble = one closed path (no seam) with a small curved tail pointing at her
  const speech =
    `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} ` +
    `H${x + 36} Q${x + 24} ${y + h + 3} ${x + 12} ${y + h + 12} Q${x + 17} ${y + h + 4} ${x + 20} ${y + h} ` +
    `H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`
  return (
    <motion.g
      initial={{ opacity: 0, y: 14, scale: 0.7 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.8, transition: { duration: 0.15 } }}
      transition={{ type: 'spring', stiffness: 360, damping: 16 }}
    >
      <motion.g animate={{ y: [0, -3, 0] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}>
        {def.kind === 'speech' ? (
          <path d={speech} fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        ) : (
          <>
            <circle cx={x + 8} cy={y + h + 12} r="5" fill="#fff" stroke={INK} strokeWidth="2.2" />
            <circle cx={x - 3} cy={y + h + 22} r="3" fill="#fff" stroke={INK} strokeWidth="2" />
            <rect x={x} y={y} width={w} height={h} rx="23" fill="#fff" stroke={INK} strokeWidth="2.5" />
          </>
        )}

        {def.text && (
          <text
            x={x + def.w / 2}
            y={y + 31}
            textAnchor="middle"
            fontFamily="Prompt, sans-serif"
            fontWeight="500"
            fontSize="21"
            fill={INK}
          >
            {def.text}
          </text>
        )}
        {def.icon === 'calendar' && (
          <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round">
            <rect x={x + 20} y={y + 13} width="24" height="22" rx="5" />
            <path d={`M${x + 20} ${y + 21} H${x + 44} M${x + 27} ${y + 9} V${y + 16} M${x + 37} ${y + 9} V${y + 16}`} />
            <circle cx={x + 32} cy={y + 28} r="2.6" fill="#58BA47" stroke="none" />
          </g>
        )}
        {def.icon === 'briefcase' && (
          <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <rect x={x + 18} y={y + 15} width="28" height="20" rx="5" />
            <path d={`M${x + 26} ${y + 15} V${y + 12} Q${x + 26} ${y + 10} ${x + 28} ${y + 10} H${x + 36} Q${x + 38} ${y + 10} ${x + 38} ${y + 12} V${y + 15}`} />
            <path d={`M${x + 18} ${y + 25} H${x + 46}`} />
            <circle cx={x + 32} cy={y + 25} r="2.6" fill="#58BA47" stroke="none" />
          </g>
        )}
        {def.icon === 'clock' && (
          <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round">
            <circle cx={x + 32} cy={y + 23} r="13" />
            <path d={`M${x + 32} ${y + 23} V${y + 15}`} />
            <path className="clock-hand" style={{ transformOrigin: `${x + 32}px ${y + 23}px` }} d={`M${x + 32} ${y + 23} H${x + 38.5}`} />
          </g>
        )}
      </motion.g>
    </motion.g>
  )
}

/** a mood plus what she says, for steps where one face is not enough (the multi-part forms) */
export type Stage = { mood: Mood; say?: string }

/** speech bubble width for a line of Thai text (combining vowels and tone marks take no room) */
const sayWidth = (t: string) => Math.min(260, Math.round(40 + 10.3 * t.replace(/[ัิ-ฺ็-๎]/g, '').length))

type Props = {
  mood: Mood
  /** replaces the bubble text of the current mood */
  say?: string
  /** shown on the floating card once the candidate picks something */
  pickLabel?: string
  pickSub?: string
  /** dressed for the interview: a navy blazer over the tee (the confirm step and the waiting room) */
  suit?: boolean
}

/** the blazer, in the illustration's body space: two panels meeting in a V over the tee, notched lapels, a pink pocket square */
function Blazer() {
  const panel = 'M94 480 C94 404 100 352 130 322 C148 306 166 298 182 280 L200 412 L200 480 Z'
  const lapel = 'M182 280 L193 374 L159 320 L169 311 L160 301 Q172 293 182 280 Z'
  const mirror = 'translate(400 0) scale(-1 1)'
  return (
    <g>
      {/* plain white in the V, so the tee's print never peeks out at the point */}
      <path d="M182 282 Q200 307 218 282 L200 412 Z" fill={TEE} />
      <path d={panel} fill={BLAZER} />
      <path d={panel} transform={mirror} fill={BLAZER} />
      <path d="M94 480 C94 404 100 352 130 322 C148 306 166 298 182 280 L200 412 L218 280 C234 298 252 306 270 322 C300 352 306 404 306 480" fill="none" stroke={BLAZER_EDGE} strokeWidth="2.500" strokeLinejoin="round" />
      <path d={lapel} fill={BLAZER_LAPEL} stroke={BLAZER_EDGE} strokeWidth="2" strokeLinejoin="round" />
      <path d={lapel} transform={mirror} fill={BLAZER_LAPEL} stroke={BLAZER_EDGE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M232 366 L262 360 L258 352 L249 357 L244 349 L238 357 Z" fill={PRINT} />
      <path d="M231 366 L264 359" stroke={BLAZER_EDGE} strokeWidth="2.500" strokeLinecap="round" />
      <circle cx="200" cy="425" r="4.500" fill={BLAZER_EDGE} />
      <circle cx="198.800" cy="423.800" r="1.300" fill="#fff" opacity=".35" />
    </g>
  )
}

export function Illustration({ mood, say, pickLabel, pickSub, suit = false }: Props) {
  // playful overrides: a poke makes her giggle, a minute alone makes her doze
  const [poke, setPoke] = useState<{ text: string; w: number } | null>(null)
  const [asleep, setAsleep] = useState(false)
  const shown: Mood = poke ? 'giggle' : asleep && mood !== 'oops' ? 'sleepy' : mood
  const f: Face = poke
    ? { ...FACES.giggle, bubble: { kind: 'speech', w: poke.w, text: poke.text } }
    : say && shown === mood
      ? { ...FACES[shown], bubble: { kind: 'speech', w: sayWidth(say), text: say } }
      : FACES[shown]

  const svgRef = useRef<SVGSVGElement>(null)
  const lastActive = useRef(0)

  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sx = useSpring(mx, { stiffness: 70, damping: 18 })
  const sy = useSpring(my, { stiffness: 70, damping: 18 })
  const figX = useTransform(sx, (v) => v * 10)
  const figY = useTransform(sy, (v) => v * 6)
  const sunX = useTransform(sx, (v) => v * -8)
  const sunY = useTransform(sy, (v) => v * -5)

  // her eyes follow the pointer, measured from her own head
  const eyeX = useMotionValue(0)
  const eyeY = useMotionValue(0)
  const gazeX = useSpring(eyeX, { stiffness: 160, damping: 20 })
  const gazeY = useSpring(eyeY, { stiffness: 160, damping: 20 })

  useEffect(() => {
    lastActive.current = Date.now()
    const wake = () => {
      lastActive.current = Date.now()
      setAsleep(false)
    }
    const onMove = (e: PointerEvent) => {
      mx.set((e.clientX / window.innerWidth - 0.5) * 2)
      my.set((e.clientY / window.innerHeight - 0.5) * 2)
      const r = svgRef.current?.getBoundingClientRect()
      if (r) {
        const dx = e.clientX - (r.left + r.width * 0.5)
        const dy = e.clientY - (r.top + r.height * 0.47)
        const d = Math.hypot(dx, dy) || 1
        const k = Math.min(1, d / 260)
        // behind the frames her eyes may only travel a little, or the lashes hit the rim when the pointer rests far away
        const reach = LOOK.glasses ? 0.45 : 1
        eyeX.set((dx / d) * 6 * k * reach)
        eyeY.set((dy / d) * 4.5 * k * reach)
      }
      wake()
    }
    const doze = window.setInterval(() => {
      if (Date.now() - lastActive.current > 60_000) setAsleep(true)
    }, 5000)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerdown', wake)
    window.addEventListener('keydown', wake)
    return () => {
      window.clearInterval(doze)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', wake)
      window.removeEventListener('keydown', wake)
    }
  }, [mx, my, eyeX, eyeY])

  const tickle = () => {
    const q = QUIPS[Math.floor(Math.random() * QUIPS.length)]
    setPoke(q)
    lastActive.current = Date.now()
    setAsleep(false)
    window.setTimeout(() => setPoke((p) => (p === q ? null : p)), 1700)
  }

  const spring = { type: 'spring', stiffness: 220, damping: 18 } as const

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

      <svg ref={svgRef} viewBox="0 0 400 440" className="ill-svg" role="img" aria-label="ภาพประกอบผู้สมัครฝึกงานที่เปลี่ยนสีหน้าตามขั้นตอน">
        <defs>
          <clipPath id="ill-clip">
            <rect x="0" y="0" width="400" height="440" />
          </clipPath>
        </defs>

        <g clipPath="url(#ill-clip)">
          {/* the company mark behind her: a rounded green diamond with the 7 cut out of it, redrawn from the Comm7 logo */}
          <motion.g style={{ x: sunX, y: sunY }}>
            <motion.g
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 90, damping: 14, delay: 0.2 }}
            >
              <g transform="translate(200 186) scale(.53) translate(-362 -316)" fill="#58BA47">
                <path d="M210 113 L296 28 Q362 -30 428 28 L512 113 Z" />
                <path d="M205 122 L72 250 Q22 314 72 378 L248 556 L398 242 L205 242 Z" />
                <path d="M584 184 L652 252 Q708 314 652 378 L428 604 Q405 626 376 632 Z" />
              </g>
            </motion.g>
          </motion.g>

          {/* person */}
          <motion.g
            initial={{ opacity: 0, y: 60 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 80, damping: 16, delay: 0.5 }}
          >
            <motion.g style={{ x: figX, y: figY, cursor: 'pointer' }} onClick={tickle}>
              {/* two layers so moods never restart each other: a gentle float that always runs, and a hop on top that settles back softly */}
              <motion.g animate={FLOAT}>
              <motion.g animate={mood === 'cheer' ? JUMP_CHEER : f.move === 'hop' && !poke ? JUMP_HOP : JUMP_REST}>
                {/* body: a small round-shouldered bust, white tee with the pink print */}
                <g>
                  <path d="M184 236 H216 V296 H184 Z" fill={SKIN_SHADE} />
                  <path d="M184 258 H216 V272 Q200 286 184 272 Z" fill="#D69E84" opacity=".55" />
                  <path
                    d="M94 480 C94 404 100 352 130 322 C148 306 166 298 182 280 Q200 304 218 280 C234 298 252 306 270 322 C300 352 306 404 306 480 Z"
                    fill={TEE}
                  />
                  <path
                    d="M94 480 C94 404 100 352 130 322 C148 306 166 298 182 280 Q200 304 218 280 C234 298 252 306 270 322 C300 352 306 404 306 480"
                    fill="none"
                    stroke={TEE_EDGE}
                    strokeWidth="2.500"
                    strokeLinejoin="round"
                  />
                  <path d="M181 281 Q200 306 219 281" fill="none" stroke={TEE_EDGE} strokeWidth="3" strokeLinecap="round" />

                  <path d={CLOUD} transform="translate(200 394) scale(2.300)" fill={PRINT} />
                  {STARS.map(([x, y, s, c], i) => (
                    <g key={i} transform={`translate(${x} ${y}) rotate(${i % 2 ? 12 : -14}) scale(${s})`}>
                      <motion.path
                        d={STAR}
                        fill={c}
                        animate={{ opacity: [1, 0.35, 1] }}
                        transition={{ duration: 2.6 + (i % 4) * 0.5, repeat: Infinity, delay: i * 0.23, ease: 'easeInOut' }}
                      />
                    </g>
                  ))}
                </g>

                {/* the blazer slips on over the tee for the interview pages and off again elsewhere */}
                <AnimatePresence initial={false}>
                  {suit && (
                    <motion.g
                      key="blazer"
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <Blazer />
                    </motion.g>
                  )}
                </AnimatePresence>

                {/* head — tilts as one piece around the neck; its own sway or nod rides on top of the mood's tilt */}
                <motion.g
                  style={{ transformOrigin: '200px 290px', transformBox: 'view-box' }}
                  animate={f.move === 'sway' && !poke ? HEAD_SWAY : f.move === 'nod' && !poke ? HEAD_NOD : HEAD_REST}
                >
                <g className={`mood-t ${poke ? 'ill-wiggle' : ''}`} style={{ transform: `rotate(${f.tilt}deg)`, transformOrigin: '200px 290px', transformBox: 'view-box' }}>
                  {/* the whole head is drawn a size up, anchored at the chin, for a big-head, cute build */}
                  <g transform="translate(200 262) scale(1.200) translate(-200 -262)">
                    <g transform={HAIR_TO_ILLUSTRATION}>
                      <HairBack />
                    </g>

                    <g transform={HAIR_TO_ILLUSTRATION}>
                      <FaceShape />
                    </g>

                    {/* brows */}
                    <motion.path fill="none" stroke={HAIR} strokeWidth="2.100" strokeLinecap="round" initial={false} animate={{ d: f.browL }} transition={spring} />
                    <motion.path fill="none" stroke={HAIR} strokeWidth="2.100" strokeLinecap="round" initial={false} animate={{ d: f.browR }} transition={spring} />

                    {/* eyes: big and shiny. look direction + size are CSS-transitioned, blink is a CSS loop */}
                    <g className="mood-t" style={{ transform: `translate(${f.look[0] * (LOOK.glasses ? 0.25 : 0.5)}px, ${f.look[1] * (LOOK.glasses ? 0.25 : 0.5)}px)` }}>
                      <motion.g style={{ x: gazeX, y: gazeY }}>
                        <g className="blink" style={{ opacity: f.closed ? 0 : 1, transition: 'opacity .2s' }}>
                          {[179, 223].map((cx) => (
                            <g key={cx} className="eye" style={{ transform: `scale(${f.eyeScale})` }}>
                              <ellipse cx={cx} cy="208" rx="5.800" ry="6.800" fill={HAIR} />
                              <circle cx={cx + 2} cy="205" r="2.300" fill="#fff" />
                              <circle cx={cx - 2} cy="211.500" r="1.100" fill="#fff" opacity=".8" />
                              <path d={`M${cx - 6.800} 204.600 Q${cx} 198 ${cx + 6.800} 204.600`} fill="none" stroke={HAIR} strokeWidth="2" strokeLinecap="round" />
                              <path d={cx < 200 ? `M${cx - 6.800} 204.600 Q${cx - 9.400} 204 ${cx - 11} 200.400` : `M${cx + 6.800} 204.600 Q${cx + 9.400} 204 ${cx + 11} 200.400`} fill="none" stroke={HAIR} strokeWidth="1.900" strokeLinecap="round" />
                            </g>
                          ))}
                        </g>
                      </motion.g>
                    </g>
                    {/* happy closed eyes ^ ^ */}
                    <g fill="none" stroke={HAIR} strokeWidth="3" strokeLinecap="round" style={{ opacity: f.closed && !f.sleepy ? 1 : 0, transition: 'opacity .2s' }}>
                      <path d="M171 210 q8 -10 16 0" />
                      <path d="M215 210 q8 -10 16 0" />
                    </g>
                    {/* drooping lids while she dozes */}
                    <g fill="none" stroke={HAIR} strokeWidth="3" strokeLinecap="round" style={{ opacity: f.sleepy ? 1 : 0, transition: 'opacity .2s' }}>
                      <path d="M171 208 q8 8 16 0" />
                      <path d="M215 208 q8 8 16 0" />
                    </g>

                    {/* nose, cheeks, the mole on her left cheek, sweat */}
                    <path d="M200 222 q-3 5 1.500 6.500" stroke={NOSE} strokeWidth="1.800" strokeLinecap="round" fill="none" />
                    <g style={{ opacity: f.cheeks, transition: 'opacity .4s' }}>
                      <circle cx="161" cy="231" r="8" fill={BLUSH} opacity=".4" />
                      <circle cx="239" cy="231" r="8" fill={BLUSH} opacity=".4" />
                    </g>
                    <circle cx="170" cy="236.500" r="1.900" fill={MOLE} />
                    <circle cx="164" cy="224" r="1.300" fill={MOLE} />
                    <path d="M262 176 q-8 12 0 18 q8 -6 0 -18Z" fill="#8FD3FF" style={{ opacity: f.sweat ? 1 : 0, transition: 'opacity .3s' }} />

                    {/* mouth */}
                    <motion.path
                      fill="none"
                      stroke={LIP}
                      strokeWidth="3.200"
                      strokeLinecap="round"
                      initial={false}
                      animate={{ d: f.mouth, opacity: f.open ? 0 : 1 }}
                      transition={spring}
                    />
                    <g style={{ opacity: f.open ? 1 : 0, transition: 'opacity .2s' }}>
                      <path d="M183 238 Q201 266 219 238 Q201 244 183 238Z" fill={MOUTH_DARK} />
                      <path d="M192 250 Q201 260 210 250 Q201 246 192 250Z" fill={BLUSH} />
                    </g>

                    {/* curtain bangs last, so they fall over the brows and cheeks */}
                    <g transform={HAIR_TO_ILLUSTRATION}>
                      <HairFront />
                    </g>

                    {/* glasses, headset, clip or hat on top of everything; each is drawn at random each visit (look.ts) */}
                    <g transform={HAIR_TO_ILLUSTRATION}>
                      <Accessories />
                    </g>
                  </g>
                </g>
                </motion.g>
              </motion.g>
              </motion.g>
            </motion.g>
          </motion.g>

          {/* speech / thought bubble that matches the mood */}
          <AnimatePresence mode="wait">
            <Bubble key={poke ? poke.text : shown} def={f.bubble} />
          </AnimatePresence>

          {/* sparkles on success */}
          <AnimatePresence>
            {(mood === 'happy' || mood === 'cheer') &&
              (mood === 'cheer' ? SPARKLES_CHEER : SPARKLES_HAPPY).map(([x, y, d]) => (
                <motion.path
                  key={`${x}-${y}`}
                  d="M0 -14 C1.500 -5 5 -1.500 14 0 C5 1.500 1.500 5 0 14 C-1.500 5 -5 1.500 -14 0 C-5 -1.500 -1.500 -5 0 -14Z"
                  fill={INK}
                  style={{ x, y }}
                  initial={{ scale: 0, rotate: -40, opacity: 0 }}
                  animate={{ scale: [0, 1.15, 1], rotate: 0, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={{ delay: d, duration: 0.6, ease: [0.34, 1.56, 0.64, 1] }}
                />
              ))}
          </AnimatePresence>
        </g>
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
