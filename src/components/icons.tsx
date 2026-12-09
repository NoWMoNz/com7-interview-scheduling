import type { SVGProps } from 'react'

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

export const Briefcase = (p: P) => (
  <svg {...base({ fill: 'currentColor', stroke: 'none', width: 30, height: 30, ...p })}>
    <path d="M9 3a2 2 0 0 0-2 2v1H5a3 3 0 0 0-3 3v2.2c0 .6.4 1.1 1 1.3 1.9.6 4.4 1.2 6.4 1.4V13a1 1 0 0 1 1-1h3.2a1 1 0 0 1 1 1v.9c2-.2 4.5-.8 6.4-1.4.6-.2 1-.7 1-1.3V9a3 3 0 0 0-3-3h-2V5a2 2 0 0 0-2-2H9Zm0 2h6v1H9V5Z" />
    <path d="M2 14.8V18a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3v-3.2c-2 .7-4.6 1.3-6.6 1.5a2.5 2.5 0 0 1-2.4 1.7h-2a2.5 2.5 0 0 1-2.4-1.7C6.6 16.100 4 15.500 2 14.800Z" />
  </svg>
)

export const Lock = (p: P) => (
  <svg {...base(p)}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    <circle cx="12" cy="15.5" r="1" fill="currentColor" stroke="none" />
  </svg>
)

export const Check = (p: P) => (
  <svg {...base({ strokeWidth: 2.6, ...p })}>
    <path d="m5 12.5 4.5 4.5L19 7.500" />
  </svg>
)

export const Chevron = ({ dir = 'right', ...p }: P & { dir?: 'left' | 'right' }) => (
  <svg {...base(p)} style={{ transform: dir === 'left' ? 'scaleX(-1)' : undefined, ...p.style }}>
    <path d="m9 5 7 7-7 7" />
  </svg>
)

export const Eye = ({ off, ...p }: P & { off?: boolean }) => (
  <svg {...base(p)}>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="m4 4 16 16" />}
  </svg>
)

export const Calendar = (p: P) => (
  <svg {...base(p)}>
    <rect x="3.500" y="5" width="17" height="15.500" rx="3" />
    <path d="M8 3v4M16 3v4M3.500 10h17" />
  </svg>
)

export const Clock = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
)

export const Video = (p: P) => (
  <svg {...base(p)}>
    <rect x="3" y="6" width="12.500" height="12" rx="3" />
    <path d="m15.500 10.500 5-3v9l-5-3" />
  </svg>
)

export const Building = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 20.500V5a1.500 1.500 0 0 1 1.500-1.500h7A1.500 1.500 0 0 1 15 5v15.500M15 9.500h3.500A1.500 1.500 0 0 1 20 11v9.500M3 20.500h18M8.500 8h3M8.500 12h3M8.500 16h3" />
  </svg>
)

export const Copy = (p: P) => (
  <svg {...base(p)}>
    <rect x="8.500" y="8.500" width="12" height="12" rx="3" />
    <path d="M15.500 8.500V6.500a3 3 0 0 0-3-3h-6a3 3 0 0 0-3 3v6a3 3 0 0 0 3 3h2" />
  </svg>
)

export const Flag = (p: P) => (
  <svg {...base({ fill: 'none', width: 30, height: 30, ...p })} viewBox="0 0 32 32">
    <path d="M9 27V5" stroke="#22252B" strokeWidth="2" />
    <path d="M9 5h12.500a1 1 0 0 1 .8 1.600L19.500 10l2.800 3.400a1 1 0 0 1-.8 1.600H9V5Z" fill="#ffffff" stroke="#22252B" strokeWidth="1.800" />
    <path d="M6 27h6" stroke="#22252B" strokeWidth="2" />
  </svg>
)

export const Spinner = (p: P) => (
  <svg {...base({ strokeWidth: 2.4, ...p })} className="spin">
    <path d="M21 12a9 9 0 1 1-6.200-8.560" />
  </svg>
)

export const Ticket = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 9a2 2 0 0 0 0 6v2a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2a2 2 0 0 1 0-6V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2Z" />
    <path d="M14 5v14" strokeDasharray="2 3" />
  </svg>
)
