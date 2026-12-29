import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'

type Props = {
  open: boolean
  title: string
  children?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** small modal for actions that touch many records, cannot be undone or go past a limit */
export function Confirm({ open, title, children, confirmLabel, cancelLabel = 'ยกเลิก', danger, onConfirm, onCancel }: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    cancelRef.current?.focus()
    // capture phase + stop: a drawer underneath also listens for Esc and must stay open
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      onCancel()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, onCancel])

  // on the admin root, not where it is written: inside the drawer (which is transformed) it could not cover the page
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="adm-modal-scrim"
          onClick={onCancel}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="adm-modal"
            role="alertdialog"
            aria-modal="true"
            aria-label={title}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          >
            <h2>{title}</h2>
            {children && <div className="adm-modal-body">{children}</div>}
            <div className="adm-modal-actions">
              <button ref={cancelRef} className="adm-btn" onClick={onCancel}>
                {cancelLabel}
              </button>
              <button className={`adm-btn ${danger ? 'danger' : 'primary'}`} onClick={onConfirm}>
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.querySelector('.adm') ?? document.body,
  )
}
