import { useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { Eye, Spinner } from '../components/icons'
import { signInStaff, type Staff } from '../store'
import { IcBack } from './icons'

// staff sign in with Supabase Auth; the username maps to an internal email (see supabase.ts)

export function AdminLogin({ onSuccess }: { onSuccess: (s: Staff) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const controls = useAnimationControls()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!username.trim() || !password) {
      setError('กรอกชื่อผู้ใช้และรหัสผ่าน')
      return
    }
    setError(null)
    setBusy(true)
    const res = await signInStaff(username, password)
    if (typeof res === 'string') {
      setBusy(false)
      setError(res === 'invalid' ? 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' : 'เชื่อมต่อระบบไม่ได้ ลองอีกครั้ง')
      void controls.start({ x: [0, -10, 9, -6, 4, 0], transition: { duration: 0.4 } })
      return
    }
    onSuccess(res)
  }

  return (
    <div className="adm-login">
      <div className="adm-login-head">
        {/* a station line crossing the page behind the logo: the product's motif */}
        <div className="adm-login-line" aria-hidden>
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <img className="adm-login-logo" src="/comm7-logo.png" alt="Comm7" width={450} height={159} />
      </div>

      <motion.form
        className="card adm-login-card"
        onSubmit={submit}
        noValidate
        animate={controls}
      >
        <p className="card-lead">
          ระบบจัดการสัมภาษณ์
          <br />
          <span className="muted">สำหรับทีม HR และผู้สัมภาษณ์</span>
        </p>

        <div className="fields">
          <label className="field">
            <input
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value)
                setError(null)
              }}
              placeholder=" "
              disabled={busy}
            />
            <span className="field-label">ชื่อผู้ใช้ (Username)</span>
          </label>
          <label className="field">
            <input
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setError(null)
              }}
              placeholder=" "
              disabled={busy}
            />
            <span className="field-label">รหัสผ่าน</span>
            <button
              type="button"
              className="field-eye"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
            >
              <Eye off={!show} />
            </button>
          </label>
        </div>

        <AnimatePresence initial={false}>
          {error && (
            <motion.p
              className="form-error"
              role="alert"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
            >
              {error}
            </motion.p>
          )}
        </AnimatePresence>

        <div className="row">
          <button type="submit" className="btn-brand" disabled={busy}>
            {busy ? (
              <span className="btn-in">
                <Spinner width={18} height={18} /> กำลังตรวจสอบ
              </span>
            ) : (
              'เข้าสู่ระบบ'
            )}
          </button>
        </div>
      </motion.form>

      <a className="adm-login-back" href="#/">
        <IcBack width={16} height={16} />
        กลับไปหน้าผู้สมัคร
      </a>
    </div>
  )
}
