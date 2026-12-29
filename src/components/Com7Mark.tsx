import { useEffect } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion'

const SPRING = { stiffness: 70, damping: 18 }

/**
 * The company mark beside the page: a rounded green diamond with the 7 cut out of it, redrawn from the COM7 logo.
 * It drifts a little with the mouse; on a phone it floats instead (.brand-mark in index.css).
 */
export function Com7Mark() {
  const still = useReducedMotion()
  // where the mouse is, -1 to 1 from the middle of the window
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const x = useTransform(useSpring(mx, SPRING), (v) => v * 10)
  const y = useTransform(useSpring(my, SPRING), (v) => v * 6)

  useEffect(() => {
    if (still) return
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      mx.set((e.clientX / window.innerWidth - 0.5) * 2)
      my.set((e.clientY / window.innerHeight - 0.5) * 2)
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [still, mx, my])

  return (
    <motion.svg
      viewBox="47 -1 633 633"
      className="brand-mark"
      fill="#58BA47"
      role="img"
      aria-label="โลโก้ COM7"
      style={{ x, y }}
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 90, damping: 14, delay: 0.2 }}
    >
      <path d="M210 113 L296 28 Q362 -30 428 28 L512 113 Z" />
      <path d="M205 122 L72 250 Q22 314 72 378 L248 556 L398 242 L205 242 Z" />
      <path d="M584 184 L652 252 Q708 314 652 378 L428 604 Q405 626 376 632 Z" />
    </motion.svg>
  )
}
