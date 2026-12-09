import { useState } from 'react'
import { motion } from 'framer-motion'

const LINKS = ['การสมัครของฉัน', 'ค้นหางาน', 'เรียนรู้เพิ่มเติม']

export function Header({ onContact }: { onContact: () => void }) {
  const [hover, setHover] = useState<string | null>(null)

  return (
    <motion.header
      className="header"
      initial={{ y: -90, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 160, damping: 20, delay: 0.05 }}
    >
      <a className="brand" href="#" onClick={(e) => e.preventDefault()}>
        <motion.img
          className="brand-logo"
          src="/comm7-logo.png"
          alt="Comm7"
          width={450}
          height={159}
          whileHover={{ scale: 1.05 }}
          transition={{ type: 'spring', stiffness: 400, damping: 18 }}
        />
        <span className="brand-sub">Careers</span>
      </a>

      <nav className="nav" onMouseLeave={() => setHover(null)}>
        {LINKS.map((l) => (
          <a
            key={l}
            href="#"
            className="nav-link"
            onClick={(e) => e.preventDefault()}
            onMouseEnter={() => setHover(l)}
            onFocus={() => setHover(l)}
            onBlur={() => setHover(null)}
          >
            {hover === l && (
              <motion.span
                layoutId="nav-hover"
                className="nav-hover"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <span className="nav-text">{l}</span>
          </a>
        ))}
        <motion.button className="btn-dark" whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={onContact}>
          ติดต่อเรา
        </motion.button>
      </nav>
    </motion.header>
  )
}
