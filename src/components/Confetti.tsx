import { useMemo } from 'react'
import { motion } from 'framer-motion'

const COLORS = ['#58BA47', '#9EDB8B', '#8C8D91', '#ffffff', '#22252B']

/** One-shot burst of paper bits, fired from the centre of its parent. */
export function Confetti({ count = 34 }: { count?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (Math.PI * 2 * i) / count + (Math.sin(i * 12.9898) * 0.5)
        const dist = 90 + ((i * 37) % 110)
        return {
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist * 0.8 - 30,
          rot: ((i * 83) % 540) - 270,
          w: 6 + ((i * 7) % 6),
          h: 4 + ((i * 5) % 8),
          c: COLORS[i % COLORS.length],
          round: i % 4 === 0,
          delay: (i % 6) * 0.015,
        }
      }),
    [count],
  )

  return (
    <div className="confetti" aria-hidden>
      {bits.map((b, i) => (
        <motion.span
          key={i}
          style={{ width: b.w, height: b.h, background: b.c, borderRadius: b.round ? 99 : 2 }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.4 }}
          animate={{ x: b.x, y: [0, b.y, b.y + 90], opacity: [1, 1, 0], rotate: b.rot, scale: 1 }}
          transition={{ duration: 1.5, delay: b.delay, ease: [0.2, 0.7, 0.3, 1], times: [0, 0.45, 1] }}
        />
      ))}
    </div>
  )
}
