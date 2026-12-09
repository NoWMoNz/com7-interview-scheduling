import { useId } from 'react'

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

/** hair behind the face: the crown and the two long curtains that fall over the shoulders */
export function HairBack() {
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
