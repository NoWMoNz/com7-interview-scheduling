import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'

/**
 * Animates its own height to match its content, so steps expand / collapse
 * smoothly and everything below slides along with them.
 * The wrapper carries padding + negative margin so decorations drawn outside
 * the content (the dashed outline behind the dark card) are not clipped.
 */
export function AutoHeight({ children, className = '' }: { children: ReactNode; className?: string }) {
  const inner = useRef<HTMLDivElement>(null)
  const [h, setH] = useState<number | 'auto'>('auto')

  useLayoutEffect(() => {
    const el = inner.current
    if (!el) return
    setH(el.getBoundingClientRect().height)
    const ro = new ResizeObserver(() => setH(el.getBoundingClientRect().height))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <motion.div
      className={`auto-h ${className}`}
      initial={false}
      animate={{ height: h }}
      transition={{ type: 'spring', stiffness: 260, damping: 32, mass: 0.9 }}
    >
      <div ref={inner}>{children}</div>
    </motion.div>
  )
}
