import { useId } from 'react'
import { LOOK } from './look'

// The helper's look, in one place: the applicant page (Illustration) and the admin helper (Mascot)
// both draw her from these colours and these hair shapes.
//
// Hair is authored in the bust space of the admin helper (a 120 x 120 box, face ellipse centred
// on 60,54 with radii 26 x 27.5, a round cheeky face). The big illustration reuses it through a transform, see HAIR_TO_ILLUSTRATION.

export const SKIN = '#F7D8C9'
export const SKIN_SHADE = '#EEC2AF'
export const HAIR = '#2A1D18'
export const HAIR_STRAND = '#4A3429'
export const HAIR_WARM = '#94623F'
export const HAIR_LIGHT = '#CBA37B'
export const HAIR_TIP = '#7B4A32'
export const BLUSH = '#F28B8B'
export const LIP = '#D8727F'
export const MOUTH_DARK = '#7A3038'
export const NOSE = '#D39C86'
export const MOLE = '#6B3F33'
export const TEE = '#FFFFFF'
export const TEE_EDGE = '#DCD5CE'
export const PRINT = '#F59AC0'
export const PRINT_GOLD = '#F7D56B'
export const FRAME = '#231B19'
export const GEAR = '#3A3340'
export const GOLD_EDGE = '#D4A52F'
export const HAT_RED = '#E0453D'
export const HAT_RED_DEEP = '#B9322C'
export const BLAZER = '#34405A'
export const BLAZER_LAPEL = '#404E6C'
export const BLAZER_EDGE = '#252E44'

/** bust space (120 x 120, head centre 60,54) to the head in the 400 x 440 illustration (face ellipse 200,205 with radii 54 x 58) */
export const HAIR_TO_ILLUSTRATION = 'translate(74.600 92.100) scale(2.090)'

/** a five-point star, centred on the origin, about 9 wide */
export const STAR = 'M0 -4.5 L1.12 -1.54 L4.28 -1.39 L1.81 .59 L2.65 3.64 L0 1.9 L-2.65 3.64 L-1.81 .59 L-4.28 -1.39 L-1.12 -1.54Z'

/** the soft cloud printed on her tee, centred on the origin, about 25 wide */
export const CLOUD = 'M-12.5 1.5 Q-8.5 -5 -3.5 -1 Q1.5 -6 6.5 -0.5 Q13.5 -2 12.5 4 Q11.5 8 6.5 7.500 H-7.500 Q-14.500 8 -12.500 1.500Z'

/** the face: an egg, full at the cheeks and softly narrowing to the chin (bust space) */
export function FaceShape() {
  return (
    <path
      d="M34 52 C34 37 44.500 26 60 26 C75.500 26 86 37 86 52 C86 61 82 71 74 77 C70 80 65 81.500 60 81.500 C55 81.500 50 80 46 77 C38 71 34 61 34 52 Z"
      fill={SKIN}
    />
  )
}

/** hair behind the face, in today's style (see look.ts) */
export function HairBack() {
  return LOOK.hair === 'bun' ? <HairUp /> : <HairDown />
}

/** hair worn up: a round bun on top with a pink tie, combed-up crown and two short wisps by the ears */
function HairUp() {
  const tip = `wisps-${useId().replace(/:/g, '')}`
  return (
    <g>
      <defs>
        <linearGradient id={tip} gradientUnits="userSpaceOnUse" x1="0" y1="44" x2="0" y2="80">
          <stop offset="0" stopColor={HAIR} />
          <stop offset=".45" stopColor={HAIR} />
          <stop offset="1" stopColor={HAIR_TIP} />
        </linearGradient>
      </defs>
      <circle cx="60" cy="8.500" r="10.500" fill={HAIR} />
      <g fill="none" stroke={HAIR_STRAND} strokeWidth=".8" strokeLinecap="round" opacity=".9">
        <path d="M51.500 6.500 Q58 -0.500 66.500 3.500" />
        <path d="M52.500 12 Q61 15.500 68 8.500" />
        <path d="M56 8.500 Q61 5 64 9" />
      </g>
      <path d="M33.500 57 C27 34 40 15.500 60 15.500 C80 15.500 93 34 86.500 57 Z" fill={HAIR} />
      <path d="M51 17.800 Q60 13.400 69 17.800" fill="none" stroke={PRINT} strokeWidth="3.200" strokeLinecap="round" />
      <g fill="none" stroke={HAIR_STRAND} strokeWidth=".8" strokeLinecap="round" opacity=".9">
        <path d="M36 44 Q40 26 53.500 19.500" />
        <path d="M84 44 Q80 26 66.500 19.500" />
      </g>
      <path d="M37 40 C31 48 30 60 31.500 70 Q32.500 76 35 79 Q35.500 70 37 62 Z" fill={`url(#${tip})`} />
      <path d="M83 40 C89 48 90 60 88.500 70 Q87.500 76 85 79 Q84.500 70 83 62 Z" fill={`url(#${tip})`} />
    </g>
  )
}

/** hair worn down: the crown and the two long curtains that fall over the shoulders */
function HairDown() {
  const tip = `tips-${useId().replace(/:/g, '')}`
  return (
    <g>
      <defs>
        <linearGradient id={tip} gradientUnits="userSpaceOnUse" x1="0" y1="56" x2="0" y2="108">
          <stop offset="0" stopColor={HAIR} />
          <stop offset=".3" stopColor={HAIR} />
          <stop offset="1" stopColor={HAIR_TIP} />
        </linearGradient>
      </defs>
      <path d="M33 54 C27 33 40 15.500 60 15.500 C80 15.500 93 33 87 54 Z" fill={HAIR} />
      <path
        d="M44 25 C34 29 27.500 40 26.500 54 C26 66 25 78 23 90 Q21.500 97 19.500 104 Q25 103 27.500 98.500 Q28.500 103 31.500 107 Q35 102 36 96 Q38 100 41 103 Q42 96 42 88 L41 66 Z"
        fill={`url(#${tip})`}
      />
      <path
        d="M76 25 C86 29 92.500 40 93.500 54 C94 66 95 77 97 88 Q98.500 94 101 100 Q95 99.500 92.500 97 Q92 102 89 105 Q85.500 100 84.500 95 Q82 98.500 79 100 Q78 94 78 88 L79 66 Z"
        fill={`url(#${tip})`}
      />
      <g fill="none" stroke={HAIR_STRAND} strokeWidth=".8" strokeLinecap="round" opacity=".9">
        <path d="M30 60 C29 74 27 88 24 100" />
        <path d="M35 66 C34.500 80 33 92 31.500 102" />
        <path d="M90 60 C91 74 93 86 96 97" />
        <path d="M85 68 C85.500 80 87 92 88.500 101" />
      </g>
    </g>
  )
}

/** curtain bangs parted in the middle, dark at the root and caramel at the tips, with a pale strand each side */
export function HairFront() {
  const grad = `bangs-${useId().replace(/:/g, '')}`
  return (
    <g>
      <defs>
        <linearGradient id={grad} gradientUnits="userSpaceOnUse" x1="0" y1="23" x2="0" y2="66">
          <stop offset="0" stopColor={HAIR} />
          <stop offset=".32" stopColor="#3B2A20" />
          <stop offset="1" stopColor={HAIR_WARM} />
        </linearGradient>
      </defs>
      <path d="M60 22.500 C49 22.500 40 29 36.500 40 C35 47 35.500 56 37 64 C39 58 40.500 50 44.500 45 C48 40.500 55 37 59.600 24.500 Z" fill={`url(#${grad})`} />
      <path d="M60 22.500 C71 22.500 80 29 83.500 40 C85 47 84.500 56 83 64 C81 58 79.500 50 75.500 45 C72 40.500 65 37 60.400 24.500 Z" fill={`url(#${grad})`} />
      <path d="M37.900 62.500 C39 57 40.600 51 44.200 46.800 L44.800 47.400 C42.300 51.500 41 56.500 40 63.500 Z" fill={HAIR_LIGHT} opacity=".8" />
      <path d="M82.100 62.500 C81 57 79.400 51 75.800 46.800 L75.200 47.400 C77.700 51.500 79 56.500 80 63.500 Z" fill={HAIR_LIGHT} opacity=".8" />
    </g>
  )
}

/** round, thick black frames with a faint tint and a glint on each lens (bust space, over the bangs) */
export function Glasses() {
  return (
    <g>
      <g fill="rgba(255,255,255,.05)" stroke={FRAME} strokeWidth="2.200">
        <circle cx="48.500" cy="55.200" r="9.800" />
        <circle cx="71.500" cy="55.200" r="9.800" />
      </g>
      <path d="M58.300 53.500 Q60 51.800 61.700 53.500" fill="none" stroke={FRAME} strokeWidth="2" strokeLinecap="round" />
      <path d="M38.800 53 L34.800 51.800 M81.200 53 L85.200 51.800" stroke={FRAME} strokeWidth="1.800" strokeLinecap="round" />
      <path d="M42.200 51 Q43.800 47.400 47.600 46.600 M65.200 51 Q66.800 47.400 70.600 46.600" fill="none" stroke="#fff" strokeWidth="1" strokeLinecap="round" opacity=".6" />
    </g>
  )
}

/** an interview headset: a band over the crown, pink cups over the hair, a small mic by her chin */
export function Headphones() {
  return (
    <g>
      <path d="M28.500 54 C24 32 39 13.500 60 13.500 C81 13.500 96 32 91.500 54" fill="none" stroke={GEAR} strokeWidth="3.600" strokeLinecap="round" />
      <path d="M30.500 43 C30 28 42.500 16.800 58 16.400" fill="none" stroke="#fff" strokeWidth=".9" strokeLinecap="round" opacity=".3" />
      <path d="M30 63 Q32 76 44.500 76.500" fill="none" stroke={GEAR} strokeWidth="1.600" strokeLinecap="round" />
      <ellipse cx="46.300" cy="76.400" rx="2.500" ry="2.100" fill={GEAR} />
      {[29, 91].map((cx) => (
        <g key={cx}>
          <rect x={cx - 5.500} y="48" width="11" height="17" rx="5.500" fill={PRINT} stroke={GEAR} strokeWidth="1.600" />
          <rect x={cx - 3.400} y="51.200" width="2.600" height="7" rx="1.300" fill="#fff" opacity=".55" />
        </g>
      ))}
    </g>
  )
}

/** a pink barrette with a gold star, pinned in her right-hand bangs */
export function HairClip() {
  return (
    <g transform="translate(72.500 31) rotate(42)">
      <rect x="-5.500" y="-1.600" width="11" height="3.200" rx="1.600" fill={PRINT} stroke="#fff" strokeWidth=".5" />
      <path d={STAR} transform="translate(5 0) scale(.72)" fill={PRINT_GOLD} stroke={GOLD_EDGE} strokeWidth=".5" strokeLinejoin="round" />
    </g>
  )
}

/** a red Santa hat flopping to her left (away from the speech bubbles), fluffy white brim and pompom */
export function SantaHat() {
  return (
    <g>
      <path d="M88 31 C86 10 70 1 54 2 C40 3 27 11 19 25 C28 18 35 17 34 31 Z" fill={HAT_RED} />
      <path d="M19 25 C28 18 35 17 34 31 L40 31 C40 21 31 17.500 19 25 Z" fill={HAT_RED_DEEP} />
      <path d="M46 7.500 C56 3 70 4.500 79 13" fill="none" stroke="#fff" strokeWidth="1.400" strokeLinecap="round" opacity=".28" />
      <path d="M31 33 Q60 14 89 33" fill="none" stroke={TEE_EDGE} strokeWidth="9" strokeLinecap="round" />
      <path d="M31 33 Q60 14 89 33" fill="none" stroke="#fff" strokeWidth="7.400" strokeLinecap="round" />
      <circle cx="19" cy="26" r="5.200" fill={TEE_EDGE} />
      <circle cx="19" cy="26" r="4.500" fill="#fff" />
    </g>
  )
}

/** a gold party hat with pink stripes for New Year, tipped toward her left */
export function PartyHat() {
  return (
    <g transform="translate(44.500 20.500) rotate(-20) scale(1.250)">
      <path d="M-9 0 L0 -19 L9 0 Q0 3 -9 0 Z" fill={PRINT_GOLD} stroke={GOLD_EDGE} strokeWidth=".6" strokeLinejoin="round" />
      <path d="M-6.630 -5 L6.630 -5 L5.210 -8 L-5.210 -8 Z" fill={PRINT} />
      <path d="M-3.790 -11 L3.790 -11 L2.370 -14 L-2.370 -14 Z" fill={PRINT} />
      <circle cx="0" cy="-19.500" r="2.900" fill={PRINT} />
    </g>
  )
}

/** everything she wears on her head today (see look.ts), drawn over the bangs in bust space */
export function Accessories() {
  return (
    <>
      {LOOK.glasses && <Glasses />}
      {LOOK.clip && <HairClip />}
      {LOOK.head === 'headphones' && <Headphones />}
      {LOOK.head === 'santa' && <SantaHat />}
      {LOOK.head === 'newyear' && <PartyHat />}
    </>
  )
}
