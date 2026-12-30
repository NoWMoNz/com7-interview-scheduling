import type { SVGProps } from 'react'

// Admin-only line icons: one stroke weight (1.8), round caps, 24px grid.
type P = SVGProps<SVGSVGElement>
const base = (p: P) => ({
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  ...p,
})

export const IcDashboard = (p: P) => (
  <svg {...base(p)}>
    <rect x="3.5" y="3.5" width="7" height="9" rx="2" />
    <rect x="13.5" y="3.5" width="7" height="5" rx="2" />
    <rect x="13.5" y="11.5" width="7" height="9" rx="2" />
    <rect x="3.5" y="15.5" width="7" height="5" rx="2" />
  </svg>
)

/** a short track with two stations: the queue is a line */
export const IcQueue = (p: P) => (
  <svg {...base(p)}>
    <circle cx="6.5" cy="5.5" r="2.5" />
    <circle cx="6.5" cy="18.5" r="2.5" />
    <path d="M6.5 8v8M12.5 5.5h8M12.5 18.5h8M12.5 12h5" />
  </svg>
)

export const IcPeople = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="8" r="3.6" />
    <path d="M4.5 20c.6-3.8 3.7-6 7.5-6s6.900 2.200 7.500 6" />
  </svg>
)

export const IcLink = (p: P) => (
  <svg {...base(p)}>
    <path d="M10 14a4 4 0 0 0 5.700 0l3.300-3.300a4 4 0 0 0-5.700-5.700l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.700 0L5 13.300A4 4 0 0 0 10.700 19l1-1" />
  </svg>
)

export const IcEvent = (p: P) => (
  <svg {...base(p)}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M8 3v4M16 3v4M3.5 10h17" />
    <path d="m9.500 15 1.800 1.800L15 13.200" />
  </svg>
)

export const IcUsers = (p: P) => (
  <svg {...base(p)}>
    <circle cx="9" cy="8.500" r="3.200" />
    <path d="M2.800 19.500c.5-3.200 3-5 6.200-5s5.700 1.800 6.200 5" />
    <path d="M15.500 5.500a3.200 3.200 0 0 1 0 6M18 14.800c1.800.6 3 2.200 3.300 4.700" />
  </svg>
)

export const IcPlus = (p: P) => (
  <svg {...base({ strokeWidth: 2.2, ...p })}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const IcClose = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)

/** a map pin: the region */
export const IcPin = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 21s-7-6-7-11.200a7 7 0 0 1 14 0C19 15 12 21 12 21z" />
    <circle cx="12" cy="9.800" r="2.500" />
  </svg>
)

/** a shop front: the BU */
export const IcShop = (p: P) => (
  <svg {...base(p)}>
    <path d="M4.500 4.500h15l1.500 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z" />
    <path d="M5 12.500v7h14v-7M10 19.500v-4h4v4" />
  </svg>
)

export const IcSearch = (p: P) => (
  <svg {...base(p)}>
    <circle cx="11" cy="11" r="6.500" />
    <path d="m16 16 4.500 4.500" />
  </svg>
)

export const IcLogout = (p: P) => (
  <svg {...base(p)}>
    <path d="M10 4.500H7A2.500 2.500 0 0 0 4.500 7v10A2.500 2.500 0 0 0 7 19.500h3" />
    <path d="M15 8l4 4-4 4M19 12H9.500" />
  </svg>
)

export const IcBack = (p: P) => (
  <svg {...base(p)}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
)

export const IcChevronDown = (p: P) => (
  <svg {...base({ strokeWidth: 2, ...p })}>
    <path d="m6 9 6 6 6-6" />
  </svg>
)

export const IcArrowUp = (p: P) => (
  <svg {...base({ strokeWidth: 2.2, ...p })}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </svg>
)

export const IcEdit = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 20h4l10.500-10.500a2.100 2.100 0 0 0-3-3L5 17v3Z" />
    <path d="m13.500 8.500 3 3" />
  </svg>
)

export const IcTrash = (p: P) => (
  <svg {...base(p)}>
    <path d="M4.500 7h15M9.500 7V5a1.500 1.500 0 0 1 1.500-1.500h2A1.500 1.500 0 0 1 14.500 5v2" />
    <path d="M6.500 7 7.300 19a2 2 0 0 0 2 1.800h5.400a2 2 0 0 0 2-1.800L17.500 7" />
  </svg>
)

export const IcMegaphone = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 10v4a1 1 0 0 0 1 1h2.500l6.500 4V5L7.500 9H5a1 1 0 0 0-1 1Z" />
    <path d="M17.500 9.500a4 4 0 0 1 0 5" />
    <path d="m7.500 15 1 4.500" />
  </svg>
)

export const IcDownload = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 4v11" />
    <path d="m7 10 5 5 5-5" />
    <path d="M5 19.5h14" />
  </svg>
)

/** an open book: the how-to */
export const IcBook = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 6.500C10 5 7.500 4.500 4 4.500v14c3.500 0 6 .500 8 2 2-1.500 4.500-2 8-2v-14c-3.500 0-6 .500-8 2Z" />
    <path d="M12 6.500v14" />
  </svg>
)
