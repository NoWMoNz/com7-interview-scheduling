import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { setMyProfile } from '../store'
import { RegionChips } from './RegionChips'
import { buLabel, type BuOrAny } from '../../supabase/functions/_shared/bu'

type Props = {
  /** the email or the regions are missing: the dialog stays until both are saved, only signing out leaves it */
  required: boolean
  /** opened by the interviewer to change what they saved */
  open: boolean
  email: string
  regions: string[]
  /** set by HR on the user page */
  bu: BuOrAny
  onClose: () => void
  onLogout: () => void
  toast: (t: string) => void
}

/** Where an interviewer gives the Google email their invitations go to, and the regions they interview for. */
export function ProfileSetup({ required, open, onClose, ...rest }: Props) {
  const shown = required || open
  useEffect(() => {
    if (!shown || required) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shown, required, onClose])

  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          className="adm-modal-scrim"
          onClick={required ? undefined : onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <ProfileForm required={required} onClose={onClose} {...rest} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// mounted each time the dialog opens, so it starts from what is saved now
function ProfileForm({ required, email: saved, regions: savedRegions, bu, onClose, onLogout, toast }: Omit<Props, 'open'>) {
  const [email, setEmail] = useState(saved)
  const [regions, setRegions] = useState(savedRegions)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLInputElement>(null)

  useEffect(() => box.current?.focus(), [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const mail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return setErr('อีเมลไม่ถูกต้อง ลองตรวจสอบตัวสะกดอีกครั้ง')
    if (regions.length === 0) return setErr('เลือกภาคที่สัมภาษณ์อย่างน้อย 1 ภาค')
    setBusy(true)
    const problem = await setMyProfile(mail, regions)
    setBusy(false)
    if (problem) return setErr(problem === 'network' ? 'เชื่อมต่อระบบไม่ได้ ลองอีกครั้ง' : 'บันทึกไม่สำเร็จ ลองตรวจอีเมลและภาคอีกครั้ง')
    onClose()
    toast('บันทึกแล้ว')
  }

  return (
    <motion.form
      className="adm-modal wide"
      role="dialog"
      aria-modal="true"
      aria-label="อีเมลและภาคที่สัมภาษณ์"
      onClick={(e) => e.stopPropagation()}
      onSubmit={submit}
      noValidate
      initial={{ opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
    >
      <h2>{required ? 'ตั้งค่าก่อนเริ่มใช้งาน' : 'อีเมลและภาคที่สัมภาษณ์'}</h2>
      <div className="adm-modal-body">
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
          <small className="adm-dim">คำเชิญสัมภาษณ์พร้อมลิงก์ Meet จะเข้า Google Calendar ของอีเมลนี้</small>
        </label>
        <div className="adm-input">
          <span>ภาคที่สัมภาษณ์ (เลือกได้หลายภาค)</span>
          <RegionChips
            value={regions}
            onChange={(v) => {
              setRegions(v)
              setErr(null)
            }}
          />
          {bu && <small className="adm-dim">BU ของคุณคือ {buLabel(bu)} ระบบจะเพิ่มคุณเข้าเฉพาะอีเวนต์ของ BU นี้ · ถ้าไม่ถูกต้อง แจ้ง HR</small>}
        </div>
        {err && (
          <p className="adm-err" role="alert">
            {err}
          </p>
        )}
      </div>
      <div className="adm-modal-actions">
        <button type="button" className="adm-btn" onClick={required ? onLogout : onClose}>
          {required ? 'ออกจากระบบ' : 'ยกเลิก'}
        </button>
        <button type="submit" className="adm-btn primary" disabled={busy}>
          {busy ? 'กำลังบันทึก' : 'บันทึก'}
        </button>
      </div>
    </motion.form>
  )
}
