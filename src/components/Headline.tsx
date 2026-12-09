import { AnimatePresence, motion } from 'framer-motion'

type Props = {
  /** changes when the copy should re-animate */
  phaseKey: string
  /** full lines above the last one */
  lines: string[]
  /** plain text that precedes the highlight on the last line */
  tail: string
  highlight: string
}

const lineVariants = {
  hidden: { y: '110%' },
  show: (i: number) => ({
    y: '0%',
    transition: { duration: 0.75, delay: 0.2 + i * 0.1, ease: [0.16, 1, 0.3, 1] as const },
  }),
  exit: { y: '-110%', transition: { duration: 0.35, ease: [0.5, 0, 0.75, 0] as const } },
}

export function Headline({ phaseKey, lines, tail, highlight }: Props) {
  return (
    <h1 className="headline" aria-live="polite">
      <AnimatePresence mode="wait" initial>
        <motion.span key={phaseKey} className="headline-block" initial="hidden" animate="show" exit="exit">
          {lines.map((line, i) => (
            <span className="line-mask" key={line}>
              <motion.span className="line" custom={i} variants={lineVariants}>
                {line}
              </motion.span>
            </span>
          ))}
          <span className="line-mask">
            <motion.span className="line" custom={lines.length} variants={lineVariants}>
              {tail}
              <span className="hl">
                <motion.span
                  className="hl-brush"
                  aria-hidden
                  variants={{
                    hidden: { clipPath: 'inset(0 100% 0 0)' },
                    show: {
                      clipPath: 'inset(0 0% 0 0)',
                      transition: { duration: 0.7, delay: 0.55 + lines.length * 0.1, ease: [0.65, 0, 0.35, 1] },
                    },
                    exit: { opacity: 0, transition: { duration: 0.2 } },
                  }}
                />
                <span className="hl-text">{highlight}</span>
              </span>
            </motion.span>
          </span>
        </motion.span>
      </AnimatePresence>
    </h1>
  )
}
