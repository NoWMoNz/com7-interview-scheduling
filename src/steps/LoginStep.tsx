import { useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { Eye, Spinner } from '../components/icons'
import { signInCandidate, signInStaffFromCandidatePage } from '../store'
import type { Stage } from '../components/Illustration'
import { RegisterForm } from './RegisterForm'

type Props = {
  onSuccess: (user: { name: string; email: string }, kind: 'login' | 'register') => void
  onFail?: () => void
  /** lets the page react (the character greets differently on the register form) */
  onModeChange?: (mode: 'login' | 'register') => void
  onMood?: (s: Stage | null) => void
  /** opens the how-to guide */
  onHowTo?: () => void
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function LoginStep({ onSuccess, onFail, onModeChange, onMood, onHowTo }: Props) {
  const [mode, setModeState] = useState<'login' | 'register'>('login')
  const setMode = (m: 'login' | 'register') => {
    setModeState(m)
    onModeChange?.(m)
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={mode}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.18 }}
      >
        {mode === 'login' ? (
          <LoginForm onSuccess={(u) => onSuccess(u, 'login')} onFail={onFail} onSwitch={() => setMode('register')} onHowTo={onHowTo} />
        ) : (
          <RegisterForm onSuccess={(u) => onSuccess(u, 'register')} onFail={onFail} onMood={onMood} onSwitch={() => setMode('login')} />
        )}
      </motion.div>
    </AnimatePresence>
  )
}

function LoginForm({
  onSuccess,
  onFail,
  onSwitch,
  onHowTo,
}: {
  onSuccess: (user: { name: string; email: string }) => void
  onFail?: () => void
  onSwitch: () => void
  onHowTo?: () => void
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const controls = useAnimationControls()

  const fail = (msg: string) => {
    setError(msg)
    onFail?.()
    void controls.start({ x: [0, -10, 9, -6, 4, 0], transition: { duration: 0.4 } })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    // no "@": a staff username (HR or interviewer), who goes to the HR page
    if (!email.includes('@')) {
      if (!email.trim() || !password) return fail('กรอกชื่อผู้ใช้และรหัสผ่าน')
      setError(null)
      setBusy(true)
      const problem = await signInStaffFromCandidatePage(email, password)
      if (problem) {
        setBusy(false)
        return fail(problem === 'invalid' ? 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' : 'เชื่อมต่อระบบไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง')
      }
      // Root reloads the page when the hash moves to the other side (each side has its own session)
      window.location.hash = '#/admin'
      return
    }
    if (!EMAIL_RE.test(email.trim())) return fail('อีเมลไม่ถูกต้อง ลองตรวจสอบตัวสะกดอีกครั้ง')
    if (password.length < 6) return fail('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')
    setError(null)
    setBusy(true)
    const res = await signInCandidate(email, password)
    if ('error' in res) {
      setBusy(false)
      return fail(
        res.error === 'invalid'
          ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง ถ้ายังไม่มีบัญชี สมัครสมาชิกก่อนได้เลย'
          : 'เชื่อมต่อระบบไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง',
      )
    }
    onSuccess({ name: res.name, email: email.trim().toLowerCase() })
  }

  return (
    <motion.form
      onSubmit={submit}
      noValidate
      className="login"
      animate={controls}
    >
      <p className="card-lead">
        เริ่มต้นด้วยการเข้าสู่ระบบ
        <br />
        <span className="muted">ใช้อีเมลเดียวกับที่ส่งใบสมัคร · ทีม HR และผู้สัมภาษณ์ใช้ชื่อผู้ใช้ได้เลย</span>
      </p>

      <div className="fields">
        <label className={`field ${email ? 'filled' : ''}`}>
          <input
            type="text"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setError(null)
            }}
            placeholder=" "
            disabled={busy}
          />
          <span className="field-label">อีเมล หรือชื่อผู้ใช้</span>
          <span className="field-line" />
        </label>

        <label className={`field ${password ? 'filled' : ''}`}>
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
          <span className="field-line" />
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
        <motion.button
          type="submit"
          className="btn-brand"
          whileHover={busy ? undefined : { y: -2 }}
          whileTap={busy ? undefined : { scale: 0.97 }}
          disabled={busy}
        >
          <AnimatePresence mode="wait" initial={false}>
            {busy ? (
              <motion.span key="b" className="btn-in" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <Spinner width={18} height={18} /> กำลังตรวจสอบ
              </motion.span>
            ) : (
              <motion.span key="i" className="btn-in" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                เข้าสู่ระบบ
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>

      <p className="switch-line">
        ยังไม่มีบัญชี?{' '}
        <button type="button" className="link-btn" onClick={onSwitch} disabled={busy}>
          สมัครสมาชิก
        </button>
      </p>
      {onHowTo && (
        <p className="switch-line howto-link">
          ใช้ครั้งแรก?{' '}
          <button type="button" className="link-btn" onClick={onHowTo} disabled={busy}>
            ดูวิธีใช้งานทีละขั้น
          </button>
        </p>
      )}
    </motion.form>
  )
}
