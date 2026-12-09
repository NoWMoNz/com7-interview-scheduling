import { useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AutoHeight } from './AutoHeight'
import { Check, Flag } from './icons'

export type StepDef = {
  id: string
  title: string
  /** short text shown on the chip after the step is finished */
  summary?: string
  content: ReactNode
}

type Props = {
  steps: StepDef[]
  current: number
  onJump: (index: number) => void
  onLockedClick: () => void
  /** seconds before the rows slide in (long on first load, short when a new section opens) */
  delay?: number
}

/** steps of one section; `current` and `onJump` use indexes inside `steps` */
export function Timeline({ steps, current, onJump, onLockedClick, delay = 0.85 }: Props) {
  // a section with a single step is just its card: no rail, no node
  const solo = steps.length === 1
  return (
    <ol className={`timeline${solo ? ' solo' : ''}`}>
      {steps.map((s, i) => (
        <StepRow
          key={s.id}
          index={i}
          step={s}
          state={i < current ? 'done' : i === current ? 'active' : 'locked'}
          isLast={i === steps.length - 1}
          delay={delay}
          onJump={() => onJump(i)}
          onLockedClick={onLockedClick}
        />
      ))}
    </ol>
  )
}

type RowProps = {
  index: number
  step: StepDef
  state: 'done' | 'active' | 'locked'
  isLast: boolean
  delay: number
  onJump: () => void
  onLockedClick: () => void
}

function StepRow({ index, step, state, isLast, delay, onJump, onLockedClick }: RowProps) {
  const [nudge, setNudge] = useState(0)

  return (
    <motion.li
      className={`step ${state}`}
      initial={{ opacity: 0, x: -28 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: delay + index * 0.08, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
    >
      {/* rail segment from this node down to the next one */}
      {!isLast && (
        <span className="rail" aria-hidden>
          <motion.i
            initial={false}
            animate={{ scaleY: state === 'done' ? 1 : 0 }}
            transition={{ duration: 0.7, ease: [0.65, 0, 0.35, 1], delay: state === 'done' ? 0.25 : 0 }}
          />
        </span>
      )}

      <span className="node-slot" aria-hidden>
        <motion.span
          className="node"
          initial={false}
          animate={{
            width: state === 'active' ? 60 : state === 'done' ? 30 : 20,
            height: state === 'active' ? 60 : state === 'done' ? 30 : 20,
            backgroundColor: state === 'active' ? '#58BA47' : state === 'done' ? '#2B2B2B' : '#F6F6F6',
          }}
          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        >
          {state === 'active' && <span className="node-pulse" />}
          <AnimatePresence mode="wait" initial={false}>
            {state === 'active' && (
              <motion.span key="f" className="node-ico" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 18 }}>
                <Flag />
              </motion.span>
            )}
            {state === 'done' && (
              <motion.span key="c" className="node-ico node-check" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}>
                <Check width={16} height={16} />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.span>
      </span>

      <div className="step-body">
        <AutoHeight>
          <AnimatePresence mode="wait" initial={false}>
            {state === 'active' ? (
              <motion.div
                key="card"
                className="card-wrap"
                initial={{ opacity: 0, y: 12, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.985, transition: { duration: 0.14 } }}
                transition={{ type: 'spring', stiffness: 300, damping: 28, delay: 0.1 }}
              >
                <span className="card-frame" aria-hidden />
                <div className="card">
                  <h2 className="sr-only">{step.title}</h2>
                  {step.content}
                </div>
              </motion.div>
            ) : (
              <motion.button
                key="chip"
                className={`chip ${state}`}
                type="button"
                aria-disabled={state === 'locked'}
                initial={{ opacity: 0, y: 6 }}
                animate={nudge ? { opacity: 1, y: 0, x: [0, -7, 6, -4, 2, 0] } : { opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={{ duration: nudge ? 0.4 : 0.22 }}
                whileHover={state === 'done' ? { y: -2 } : undefined}
                whileTap={state === 'done' ? { scale: 0.97 } : undefined}
                onClick={() => {
                  if (state === 'locked') {
                    setNudge((n) => n + 1)
                    onLockedClick()
                  } else onJump()
                }}
              >
                <span className="chip-title">{step.title}</span>
                {state === 'done' && step.summary && <span className="chip-sum">{step.summary}</span>}
              </motion.button>
            )}
          </AnimatePresence>
        </AutoHeight>
      </div>
    </motion.li>
  )
}
