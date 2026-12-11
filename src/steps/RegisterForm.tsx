import { useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { Eye, Spinner } from '../components/icons'
import { GROUPS, emptyApplication, type Application } from '../application'
import { firstName, precheckRegistration, registerCandidate, saveApplication, uploadResume, type RegisterError } from '../store'
import type { Stage } from '../components/Illustration'
import { ApplicationStep } from './ApplicationStep'

type Props = {
  onSuccess: (user: { name: string; email: string }) => void
  onFail?: () => void
  onSwitch: () => void
  onMood?: (s: Stage | null) => void
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^0\d{9}$/

type Values = {
  name: string
  nationalId: string
  phone: string
  email: string
  password: string
  confirm: string
}

const EMPTY: Values = { name: '', nationalId: '', phone: '', email: '', password: '', confirm: '' }

const idDigits = (s: string) => s.replace(/\D/g, '')

/** what to tell the person when the server says no */
const PROBLEM: Record<RegisterError, string> = {
  exists: 'อีเมลนี้สมัครสมาชิกแล้ว ลองเข้าสู่ระบบแทน',
  id_taken: 'เลขบัตรประชาชนนี้มีบัญชีอยู่แล้ว ลองเข้าสู่ระบบด้วยอีเมลที่เคยสมัครไว้',
  not_listed: 'ไม่พบเลขบัตรประชาชนนี้ในรายชื่อผู้สมัคร ตรวจสอบเลขอีกครั้ง หรือติดต่อ HR',
  interview_failed: 'ขออภัย ผลสัมภาษณ์ของคุณไม่ผ่านเกณฑ์ จึงสมัครรอบนี้ไม่ได้',
  unavailable: 'ตรวจสอบรายชื่อผู้สมัครไม่ได้ชั่วคราว ลองอีกครั้งในอีกสักครู่',
  invalid: 'สร้างบัญชีไม่สำเร็จ ตรวจสอบข้อมูลแล้วลองอีกครั้ง',
  network: 'สร้างบัญชีไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง',
}

function validate(v: Values): string | null {
  if (!v.name.trim()) return 'กรุณากรอกชื่อ-นามสกุล'
  if (!/^\d{13}$/.test(idDigits(v.nationalId))) return 'เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก'
  if (!PHONE_RE.test(v.phone.replace(/[\s-]/g, ''))) return 'เบอร์โทรไม่ถูกต้อง ต้องเป็นตัวเลข 10 หลัก เช่น 081-234-5678'
  if (!EMAIL_RE.test(v.email.trim())) return 'อีเมลไม่ถูกต้อง ลองตรวจสอบตัวสะกดอีกครั้ง'
  if (v.password.length < 6) return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'
  if (v.password !== v.confirm) return 'รหัสผ่านสองช่องไม่ตรงกัน'
  return null
}

const blankApplication = (v: Values): Application => ({
  ...emptyApplication({
    name: v.name.trim(),
    phone: v.phone.replace(/[\s-]/g, ''),
    email: v.email.trim(),
    university: '',
    major: '',
    positionType: '',
    positionApplied: '',
  }),
  nationalId: idDigits(v.nationalId),
})

const registration = (v: Values, university = '', major = '') => ({
  name: v.name.trim(),
  phone: v.phone.replace(/[\s-]/g, ''),
  email: v.email.trim().toLowerCase(),
  password: v.password,
  university,
  major,
  nationalId: idDigits(v.nationalId),
})

export function RegisterForm({ onSuccess, onFail, onSwitch, onMood }: Props) {
  const [v, setV] = useState<Values>(EMPTY)
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [phase, setPhase] = useState<'account' | 'profile'>('account')
  const [draft, setDraft] = useState<Application | null>(null)
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const controls = useAnimationControls()

  const set = (key: keyof Values) => (e: { target: { value: string } }) => {
    setV((s) => ({ ...s, [key]: e.target.value }))
    setError(null)
  }

  const fail = (msg: string) => {
    setError(msg)
    onFail?.()
    void controls.start({ x: [0, -10, 9, -6, 4, 0], transition: { duration: 0.4 } })
  }

  const toProfile = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const problem = validate(v)
    if (problem) return fail(problem)
    setError(null)
    // ask the applicant sheet now, before the long application, so nobody fills it in for nothing
    setBusy(true)
    const refused = await precheckRegistration(registration(v))
    setBusy(false)
    if (refused) return fail(PROBLEM[refused])
    // the account page can be revisited: its fields refresh the profile, everything typed after stays
    const fresh = blankApplication(v)
    setDraft((d) =>
      d ? { ...d, fullname: fresh.fullname, phone: fresh.phone, email: fresh.email, nationalId: fresh.nationalId } : fresh,
    )
    setPhase('profile')
  }

  const finish = async () => {
    if (!draft || busy) return
    setBusy(true)
    const account = registration(v, draft.institution.trim(), draft.major.trim())
    const problem = await registerCandidate(account)
    if (problem) {
      setBusy(false)
      // the account fields live on the first page: go back there to show what is wrong
      // (no shake: the form is only mounting again now)
      setPhase('account')
      setError(PROBLEM[problem])
      onFail?.()
      return
    }
    // signed in now: the profile and the file are saved as this person
    const uploaded = resumeFile ? await uploadResume(account.email, resumeFile) : false
    saveApplication(account.email, { ...draft, email: account.email, resume: uploaded ? draft.resume : undefined })
    onSuccess({ name: firstName(account.name), email: account.email })
  }

  const field = (
    key: keyof Values,
    label: string,
    extra: { type?: string; autoComplete?: string; inputMode?: 'tel' | 'email' | 'text' | 'numeric'; wide?: boolean } = {},
  ) => (
    <label className={`field ${v[key] ? 'filled' : ''} ${extra.wide ? 'wide' : ''}`}>
      <input
        type={extra.type ?? 'text'}
        autoComplete={extra.autoComplete}
        inputMode={extra.inputMode}
        value={v[key]}
        onChange={set(key)}
        placeholder=" "
        disabled={busy}
      />
      <span className="field-label">{label}</span>
      <span className="field-line" />
    </label>
  )

  const pwType = show ? 'text' : 'password'

  if (phase === 'profile' && draft) {
    return (
      <ApplicationStep
        groups={GROUPS}
        value={draft}
        onChange={setDraft}
        resumeFile={resumeFile}
        onResumeFile={setResumeFile}
        lead="ข้อมูลของคุณกรอกครั้งเดียว ใช้สมัครได้ทุกอีเวนต์"
        backLabel="กลับไปหน้าบัญชี"
        doneLabel={busy ? 'กำลังสร้างบัญชี' : 'สมัครสมาชิก'}
        onBack={() => setPhase('account')}
        onMood={onMood}
        onNext={() => void finish()}
      />
    )
  }

  return (
    <motion.form onSubmit={toProfile} noValidate className="login register" animate={controls}>
      <p className="card-lead">
        สมัครสมาชิกใหม่
        <br />
        <span className="muted">เริ่มจากบัญชี แล้วกรอกใบสมัครอีก {GROUPS.length} ส่วน กรอกครั้งเดียวใช้ได้ทุกอีเวนต์</span>
      </p>

      <div className="fields two">
        {field('name', 'ชื่อ-นามสกุล', { autoComplete: 'name', wide: true })}
        {field('nationalId', 'เลขบัตรประชาชน 13 หลัก', { inputMode: 'numeric', autoComplete: 'off', wide: true })}
        {field('phone', 'เบอร์โทร', { type: 'tel', autoComplete: 'tel', inputMode: 'tel' })}
        {field('email', 'อีเมล', { type: 'email', autoComplete: 'email', inputMode: 'email' })}
        {field('password', 'รหัสผ่าน', { type: pwType, autoComplete: 'new-password' })}
        <label className={`field ${v.confirm ? 'filled' : ''}`}>
          <input
            type={pwType}
            autoComplete="new-password"
            value={v.confirm}
            onChange={set('confirm')}
            placeholder=" "
            disabled={busy}
          />
          <span className="field-label">ยืนยันรหัสผ่าน</span>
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
        <motion.button type="submit" className="btn-brand" whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
          <span className="btn-in">{busy ? <Spinner width={18} height={18} /> : 'ถัดไป'}</span>
        </motion.button>
      </div>

      <p className="switch-line">
        มีบัญชีแล้ว?{' '}
        <button type="button" className="link-btn" onClick={onSwitch}>
          เข้าสู่ระบบ
        </button>
      </p>
    </motion.form>
  )
}
