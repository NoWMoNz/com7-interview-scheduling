import { Fragment } from 'react'
import { motion } from 'framer-motion'
import { Check } from './icons'

const PHASES = ['จองคิว', 'สัมภาษณ์', 'ประกาศผล']

/** the whole journey in one quiet line: where the candidate is, and what comes after */
export function PhaseBar({ current }: { current: number }) {
  return (
    <motion.ol
      className="phasebar"
      aria-label="ขั้นตอนทั้งหมด"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.6, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      {PHASES.map((label, i) => {
        const state = i < current ? 'done' : i === current ? 'active' : 'next'
        return (
          <Fragment key={label}>
            {i > 0 && <li className={`phase-line ${i <= current ? 'done' : ''}`} aria-hidden />}
            <li className={`phase ${state}`} aria-current={state === 'active' ? 'step' : undefined}>
              <span className="phase-dot">{state === 'done' && <Check width={12} height={12} />}</span>
              {label}
            </li>
          </Fragment>
        )
      })}
    </motion.ol>
  )
}
