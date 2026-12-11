import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { setMyEmail } from '../store'

/**
 * Shown right after sign-in to a staff member (HR or interviewer) who has no email yet: interview invitations
 * and the Meet link go to the Google Calendar of that address. "Later" hides it until the next sign-in.
 */
export function EmailPrompt({ needed, toast }: { needed: boolean; toast: (t: string) => void }) {
  const [later, setLater] = useState(false)
  // stays mounted so the dialog can fade out once the email is saved
  const open = needed && !later
  const setOpen = (v: boolean) => setLater(!v)
  const [email, setEmail] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    box.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const mail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return setErr('อีเมลไม่ถูกต้อง ลองตรวจสอบตัวสะกดอีกครั้ง')
    setBusy(true)
    const problem = await setMyEmail(mail)
    setBusy(false)
    if (problem) return setErr(problem === 'network' ? 'เชื่อมต่อระบบไม่ได้ ลองอีกครั้ง' : 'อีเมลไม่ถูกต้อง ลองตรวจสอบตัวสะกดอีกครั้ง')
    setOpen(false)
    toast('บันทึกอีเมลแล้ว คำเชิญสัมภาษณ์จะส่งไปที่อีเมลนี้')
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="adm-modal-scrim"
          onClick={() => setOpen(false)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.form
            className="adm-modal"
            role="dialog"
            aria-modal="true"
            aria-label="ใส่อีเมลสำหรับรับนัดสัมภาษณ์"
            onClick={(e) => e.stopPropagation()}
            onSubmit={submit}
            noValidate
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          >
            <h2>ใส่อีเมลที่ใช้รับนัดสัมภาษณ์</h2>
            <div className="adm-modal-body">
              <p>
                ยังไม่มีอีเมลในบัญชีของคุณ ใส่อีเมล <strong>Google</strong> ที่ใช้งานอยู่ เพื่อรับคำเชิญสัมภาษณ์เข้า Google Calendar พร้อมลิงก์ห้อง Meet
              </p>
              <label className="adm-input">
                <span>อีเมล (Google)</span>
                <input
                  ref={box}
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setErr(null)
                  }}
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="name@gmail.com"
                />
              </label>
              {err && (
                <p className="adm-err" role="alert">
                  {err}
                </p>
              )}
            </div>
            <div className="adm-modal-actions">
              <button type="button" className="adm-btn" onClick={() => setOpen(false)}>
                ไว้ทีหลัง
              </button>
              <button type="submit" className="adm-btn primary" disabled={busy}>
                {busy ? 'กำลังบันทึก' : 'บันทึกอีเมล'}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
