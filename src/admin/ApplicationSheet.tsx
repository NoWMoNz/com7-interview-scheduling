import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, useIsPresent } from 'framer-motion'
import { applicationGroups, type Application } from '../application'
import { formatStamp } from './labels'

type Props = { application: Application; place: string; onClose: () => void }

/** an A4 page of the application; "บันทึกเป็น PDF" opens the browser's print dialog, which only prints this sheet */
export function ApplicationSheet({ application: a, place, onClose }: Props) {
  // while it fades out it is still mounted: it must not keep catching Esc meant for the drawer
  const present = useIsPresent()
  const presentRef = useRef(present)
  useEffect(() => {
    presentRef.current = present
  }, [present])

  useEffect(() => {
    // capture phase + stop: the drawer underneath also listens for Esc and must stay open
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !presentRef.current) return
      e.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  return createPortal(
    <motion.div
      className="print-root"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      role="dialog"
      aria-modal="true"
      aria-label={`ใบสมัคร ${a.fullname}`}
      // a click on the dark area around the sheet closes it, like the drawer
      onClick={(e) => {
        const t = e.target as HTMLElement
        if (t === e.currentTarget || t.classList.contains('sheet-bar')) onClose()
      }}
    >
      <div className="sheet-bar">
        <button className="adm-btn" onClick={onClose}>
          ปิด
        </button>
        <button className="adm-btn primary" onClick={() => window.print()}>
          บันทึกเป็น PDF
        </button>
      </div>
      <motion.article
        className="sheet"
        initial={{ opacity: 0, y: 28, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 320, damping: 30 }}
      >
        <header className="sheet-head">
          <h1>ใบสมัคร {a.fullname}</h1>
          <p>
            {[place, a.submittedAt && `ส่งเมื่อ ${formatStamp(a.submittedAt)}`].filter(Boolean).join(' · ')}
          </p>
        </header>
        {applicationGroups(a, place).map((g) => (
          <section key={g.title} className="sheet-sec">
            <h2>{g.title}</h2>
            <dl>
              {g.rows.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </motion.article>
    </motion.div>,
    document.body,
  )
}
