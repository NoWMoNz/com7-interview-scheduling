import { useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { Eye, Spinner } from '../components/icons'
import { GROUPS, emptyApplication, type Application } from '../application'
import { loadLocations } from '../locations'
import { prefillApplication, type Prefill } from '../prefill'
import { firstName, lookupPerson, precheckRegistration, registerCandidate, saveApplication, uploadResume, type RegisterError } from '../store'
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
  interview_failed: 'ขออภัย ผลสัมภาษณ์ของคุณไม่ผ่านเกณฑ์ จึงสมัครรอบนี้ไม่ได้',
  unavailable: 'ตรวจสอบรายชื่อผู้สมัครไม่ได้ชั่วคราว ลองอีกครั้งในอีกสักครู่',
  invalid: 'สร้างบัญชีไม่สำเร็จ ตรวจสอบข้อมูลแล้วลองอีกครั้ง',
  network: 'สร้างบัญชีไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง',
}

/** where the search of HR's applicant sheet stands */
type Lookup = 'idle' | 'searching' | 'found' | 'none' | 'limited'

const LOOKUP_NOTE: Record<Lookup, string> = {
  idle: '',
  searching: 'กำลังค้นข้อมูลของคุณ…',
  found: 'พบข้อมูลของคุณ เติมให้เรียบร้อยแล้ว ตรวจดูและแก้ได้',
  none: 'ไม่พบข้อมูลเดิมที่ตรงกับเลขบัตรและเบอร์นี้ กรอกเองได้เลย',
  limited: 'ลองหลายครั้งเกินไป กรอกข้อมูลเองได้เลย',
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
  const [lookup, setLookup] = useState<Lookup>('idle')
  /** what the applicant sheet had, and for which ID; applied = already copied into the application */
  const sheet = useRef<{ nationalId: string; person: Prefill; applied: boolean } | null>(null)
  /** the newest question asked, so a late answer to an older one is dropped */
  const asked = useRef('')

  const find = async (next: Values) => {
    const nationalId = idDigits(next.nationalId)
    const phone = next.phone.replace(/[\s-]/g, '')
    // once found, a different phone number is just a new phone number
    if (sheet.current) return
    if (nationalId.length !== 13 || !PHONE_RE.test(phone)) {
      asked.current = ''
      setLookup('idle')
      return
    }
    const key = `${nationalId}|${phone}`
    if (asked.current === key) return
    asked.current = key
    setLookup('searching')
    const res = await lookupPerson(nationalId, phone)
    if (asked.current !== key) return
    if (res.status === 'found') {
      const { person } = res
      sheet.current = { nationalId, person, applied: false }
      setV((s) => ({ ...s, name: s.name.trim() ? s.name : person.name, email: s.email.trim() ? s.email : person.email }))
    }
    if (res.status === 'unavailable') asked.current = ''
    setLookup(res.status === 'unavailable' ? 'idle' : res.status)
  }

  const set = (key: keyof Values) => (e: { target: { value: string } }) => {
    let next = { ...v, [key]: e.target.value }
    // another ID number is another person: what the sheet filled in for the last one goes
    const had = sheet.current
    if (had && idDigits(next.nationalId) !== had.nationalId) {
      next = { ...next, name: next.name === had.person.name ? '' : next.name, email: next.email === had.person.email ? '' : next.email }
      sheet.current = null
      setDraft(null)
      setLookup('idle')
    }
    setV(next)
    setError(null)
    if (key === 'nationalId' || key === 'phone') void find(next)
  }

  const fail = (msg: string) => {
    setError(msg)
    onFail?.()
    void controls.start({ x: [0, -10, 9, -6, 4, 0], transition: { duration: 0.4 } })
  }

  const toProfile = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || lookup === 'searching') return
    const problem = validate(v)
    if (problem) return fail(problem)
    setError(null)
    // ask the applicant sheet now, before the long application, so nobody fills it in for nothing
    setBusy(true)
    const refused = await precheckRegistration(registration(v))
    const had = sheet.current
    const fill = had && !had.applied ? had : null
    const provinces = fill ? await loadLocations().then(Object.keys, () => []) : []
    setBusy(false)
    if (refused) return fail(PROBLEM[refused])
    if (fill) fill.applied = true
    // the account page can be revisited: its fields refresh the profile, everything typed after stays
    const fresh = blankApplication(v)
    setDraft((d) => {
      const base = d ? { ...d, fullname: fresh.fullname, phone: fresh.phone, email: fresh.email, nationalId: fresh.nationalId } : fresh
      return fill ? prefillApplication(base, fill.person, provinces) : base
    })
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
        lead={lookup === 'found' ? 'เติมข้อมูลเดิมให้แล้ว ตรวจแต่ละส่วนและกรอกช่องที่ยังว่าง' : 'ข้อมูลของคุณกรอกครั้งเดียว ใช้สมัครได้ทุกอีเวนต์'}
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
        <span className="muted">ใส่เลขบัตรและเบอร์โทรก่อน ถ้าเคยยื่นใบสมัครไว้ ระบบจะเติมข้อมูลให้</span>
      </p>

      <div className="fields two">
        {field('nationalId', 'เลขบัตรประชาชน 13 หลัก', { inputMode: 'numeric', autoComplete: 'off' })}
        {field('phone', 'เบอร์โทร', { type: 'tel', autoComplete: 'tel', inputMode: 'tel' })}
        <p className={`reg-lookup wide ${lookup}`} role="status">
          {LOOKUP_NOTE[lookup]}
        </p>
        {field('name', 'ชื่อ-นามสกุล', { autoComplete: 'name', wide: true })}
        {field('email', 'อีเมล', { type: 'email', autoComplete: 'email', inputMode: 'email', wide: true })}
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
        <motion.button type="submit" className="btn-brand" disabled={lookup === 'searching'} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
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
