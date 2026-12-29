import { useEffect, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

type Props = {
  /** who is signed in, if anyone */
  user: { name: string; email: string } | null
  /** the address they get mail at; '' while there is none */
  mail: string
  /** the header link for what is on screen now, if any */
  active: 'mine' | 'faq' | 'regions' | 'howto' | null
  onMyApplication: () => void
  onPickRegion: () => void
  onFaq: () => void
  onHowTo: () => void
  onLogout: () => void
}

/** the letter on the name chip; a Thai leading vowel (เ แ โ ใ ไ) keeps the consonant after it */
const initial = (name: string) => {
  const n = name.trim()
  return /^[เแโใไ]/.test(n) ? n.slice(0, 2) : n.charAt(0)
}

const svg = (d: string) => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
)

/** one small line icon per menu row */
const ICON: Record<string, ReactNode> = {
  การสมัครของฉัน: svg('M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4'),
  เลือกภาค: svg('M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0C18.500 15.400 12 21 12 21ZM12 12.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400Z'),
  วิธีใช้งาน: svg('M4 5.500A1.500 1.500 0 0 1 5.500 4H10a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4ZM20 5.500A1.500 1.500 0 0 0 18.500 4H14a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6Z'),
  เรียนรู้เพิ่มเติม: svg('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.600 9.400a2.500 2.500 0 1 1 3.600 2.200c-.7.400-1.200.9-1.200 1.700M12 16.800v.1'),
  logout: svg('M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M16 8l4 4-4 4M20 12H9'),
}

export function Header({ user, mail, active, onMyApplication, onPickRegion, onFaq, onHowTo, onLogout }: Props) {
  const [hover, setHover] = useState<string | null>(null)
  const [menu, setMenu] = useState(false)

  // the menu closes on a click elsewhere or Esc
  useEffect(() => {
    if (!menu) return
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest('.pop-wrap')) setMenu(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [menu])

  const links: [string, () => void, boolean][] = [
    ['การสมัครของฉัน', onMyApplication, active === 'mine'],
    ['เลือกภาค', onPickRegion, active === 'regions'],
    ['วิธีใช้งาน', onHowTo, active === 'howto'],
    ['เรียนรู้เพิ่มเติม', onFaq, active === 'faq'],
  ]

  const pick = (go: () => void) => {
    setMenu(false)
    go()
  }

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
          alt="COM7"
          width={450}
          height={159}
          whileHover={{ scale: 1.05 }}
          transition={{ type: 'spring', stiffness: 400, damping: 18 }}
        />
        <span className="brand-sub">Careers</span>
      </a>

      <nav className="nav" onMouseLeave={() => setHover(null)}>
        {links.map(([label, go, on]) => (
          <a
            key={label}
            href="#"
            className={`nav-link ${on ? 'on' : ''}`}
            aria-current={on ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault()
              pick(go)
            }}
            onMouseEnter={() => setHover(label)}
            onFocus={() => setHover(label)}
            onBlur={() => setHover(null)}
          >
            {hover === label && (
              <motion.span
                layoutId="nav-hover"
                className="nav-hover"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <span className="nav-text">{label}</span>
          </a>
        ))}

        {/* signed in: the name chip; a visitor on a phone (where the links are hidden): a menu button */}
        <div className="pop-wrap">
          {user ? (
            <button className="user-chip" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
              <span className="user-dot" aria-hidden>
                {initial(user.name)}
              </span>
              <span className="user-name">คุณ{user.name}</span>
            </button>
          ) : (
            <button className="menu-btn" aria-expanded={menu} aria-label="เมนู" onClick={() => setMenu((m) => !m)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          )}
          <AnimatePresence>
            {menu && (
              <motion.div
                className="pop"
                initial={{ opacity: 0, y: -8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.14 } }}
                transition={{ type: 'spring', stiffness: 440, damping: 32 }}
              >
                {user && (
                  <div className="pop-user">
                    <span className="user-dot" aria-hidden>
                      {initial(user.name)}
                    </span>
                    <div>
                      <p className="pop-title">คุณ{user.name}</p>
                      {mail && <p className="pop-note">{mail}</p>}
                    </div>
                  </div>
                )}
                {links.map(([label, go], i) => (
                  // the header links are already on screen on a wide window; the name menu repeats only "my application" there
                  <button key={label} type="button" className={`pop-item ${user && i === 0 ? '' : 'm-only'}`} onClick={() => pick(go)}>
                    {ICON[label]}
                    {label}
                  </button>
                ))}
                {user && (
                  <button type="button" className="pop-item danger" onClick={() => pick(onLogout)}>
                    {ICON.logout}
                    ออกจากระบบ
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </nav>
    </motion.header>
  )
}
