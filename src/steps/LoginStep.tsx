import { useEffect, useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { Spinner } from '../components/icons'
import { GROUPS, emptyApplication, validateGroup, type Application, type Group } from '../application'
import { loadLocations } from '../locations'
import { prefillApplication } from '../prefill'
import { enterSite, findApplication, firstName, saveApplication, signOut, uploadResume } from '../store'
import type { Stage } from '../components/Illustration'
import { ApplicationStep } from './ApplicationStep'
import { HrResult } from './HrResult'
import type { Slip } from '../../supabase/functions/_shared/person'

/** where the way in stands: the form, the news that HR passed them, what is missing from the application, or HR's result for someone who cannot book */
export type EntryMode = 'login' | 'passed' | 'profile' | 'waiting' | 'failed' | 'contact'

type User = { name: string; email: string }

type Props = {
  onSuccess: (user: User) => void
  onFail?: () => void
  /** lets the headline and the character follow; `name` is who the result is about */
  onModeChange?: (mode: EntryMode, name: string) => void
  onMood?: (s: Stage | null) => void
  /** opens the how-to guide */
  onHowTo?: () => void
}

type View =
  | { mode: 'login' }
  | { mode: 'passed' | 'profile'; slip: Slip; user: User; draft: Application; groups: Group[] }
  | { mode: 'waiting' | 'failed' | 'contact'; slip: Slip }

export function LoginStep({ onSuccess, onFail, onModeChange, onMood, onHowTo }: Props) {
  const [view, setView] = useState<View>({ mode: 'login' })
  const name = view.mode === 'login' ? '' : firstName(view.slip.name)
  const leave = () => {
    void signOut()
    setView({ mode: 'login' })
  }
  useEffect(() => {
    onModeChange?.(view.mode, name)
    // only a change of view is news; the page hands in a new callback on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.mode, name])

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={view.mode}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.18 }}
      >
        {view.mode === 'login' ? (
          <EnterForm onSuccess={onSuccess} onFail={onFail} onHowTo={onHowTo} onView={setView} />
        ) : view.mode === 'passed' ? (
          <HrResult mode="passed" slip={view.slip} onNext={() => setView({ ...view, mode: 'profile' })} onBack={leave} />
        ) : view.mode === 'profile' ? (
          <Profile user={view.user} start={view.draft} groups={view.groups} onMood={onMood} onSuccess={onSuccess} onBack={leave} />
        ) : (
          <HrResult mode={view.mode} slip={view.slip} onBack={() => setView({ mode: 'login' })} />
        )}
      </motion.div>
    </AnimatePresence>
  )
}

const WHY = {
  not_found: 'ไม่พบข้อมูล หรือเลขบัตรกับเบอร์โทรไม่ตรงกัน ตรวจแล้วลองอีกครั้ง หรือติดต่อ HR',
  limited: 'ลองหลายครั้งเกินไป รอ 1 ชั่วโมงแล้วลองใหม่',
  unavailable: 'เชื่อมต่อระบบไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง',
}

function EnterForm({
  onSuccess,
  onFail,
  onHowTo,
  onView,
}: {
  onSuccess: (user: User) => void
  onFail?: () => void
  onHowTo?: () => void
  onView: (v: View) => void
}) {
  const [nationalId, setNationalId] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const controls = useAnimationControls()

  const fail = (msg: string) => {
    setBusy(false)
    setError(msg)
    onFail?.()
    void controls.start({ x: [0, -10, 9, -6, 4, 0], transition: { duration: 0.4 } })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const id = nationalId.replace(/\D/g, '')
    const tel = phone.replace(/\D/g, '')
    if (id.length !== 13) return fail('เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก')
    if (!/^0\d{9}$/.test(tel)) return fail('เบอร์โทรไม่ถูกต้อง ต้องเป็นตัวเลข 10 หลัก เช่น 081-234-5678')
    setError(null)
    setBusy(true)
    const res = await enterSite(id, tel)
    if (!('name' in res)) return fail(WHY[res.status])
    const slip: Slip = { name: res.name, school: res.school, ta: res.ta, absent: res.absent }
    if (res.status !== 'in') return onView({ mode: res.status, slip })

    const user = { name: firstName(res.name), email: res.email }
    const filed = findApplication(res.email)
    // finished before: straight in (a booking without a finished application still needs one)
    if (filed?.pdpa) return onSuccess(user)
    const provinces = await loadLocations().then(Object.keys, () => [] as string[])
    const blank = emptyApplication({ name: res.name, phone: res.phone, email: res.email, university: '', major: '', positionType: '', positionApplied: '' })
    const draft = prefillApplication(filed ?? { ...blank, nationalId: id }, res.person, provinces)
    // the sheet has most of the answers: only the parts with something still missing are shown (the consent is always one),
    // and the contact part, so the meeting email is always looked at
    onView({ mode: 'passed', slip, user, draft, groups: GROUPS.filter((g) => g === 'contact' || Object.keys(validateGroup(g, draft)).length > 0) })
  }

  const field = (label: string, value: string, set: (v: string) => void, extra: { type?: string; autoComplete: string; inputMode: 'numeric' | 'tel' }) => (
    <label className={`field ${value ? 'filled' : ''}`}>
      <input
        type={extra.type ?? 'text'}
        inputMode={extra.inputMode}
        autoComplete={extra.autoComplete}
        value={value}
        onChange={(e) => {
          set(e.target.value)
          setError(null)
        }}
        placeholder=" "
        disabled={busy}
      />
      <span className="field-label">{label}</span>
      <span className="field-line" />
    </label>
  )

  return (
    <motion.form onSubmit={(e) => void submit(e)} noValidate className="login" animate={controls}>
      <p className="card-lead">
        ดูผลและนัดสัมภาษณ์
        <br />
        <span className="muted">กรอกเลขบัตรประชาชนและเบอร์โทรที่ใช้ในใบสมัคร ไม่ต้องสมัครสมาชิก</span>
      </p>

      <div className="fields">
        {field('เลขบัตรประชาชน 13 หลัก', nationalId, setNationalId, { autoComplete: 'off', inputMode: 'numeric' })}
        {field('เบอร์โทร', phone, setPhone, { type: 'tel', autoComplete: 'tel', inputMode: 'tel' })}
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

      {onHowTo && (
        <p className="switch-line howto-link">
          ใช้ครั้งแรก?{' '}
          <button type="button" className="link-btn" onClick={onHowTo} disabled={busy}>
            ดูวิธีใช้งานทีละขั้น
          </button>
        </p>
      )}
      <p className="switch-line">
        {/* the HR page has its own sign-in; Root reloads when the hash moves to that side */}
        <a className="link-btn" href="#/admin">
          เจ้าหน้าที่เข้าสู่ระบบ
        </a>
      </p>
    </motion.form>
  )
}

function Profile({
  user,
  start,
  groups,
  onMood,
  onSuccess,
  onBack,
}: {
  user: User
  start: Application
  groups: Group[]
  onMood?: (s: Stage | null) => void
  onSuccess: (user: User) => void
  onBack: () => void
}) {
  const [draft, setDraft] = useState(start)
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)

  const finish = async () => {
    if (busy) return
    setBusy(true)
    const uploaded = resumeFile ? await uploadResume(user.email, resumeFile) : false
    // not saved: the form stays, with everything typed into it
    if (await saveApplication(user.email, { ...draft, resume: uploaded ? draft.resume : undefined })) onSuccess(user)
    else setBusy(false)
  }

  return (
    <ApplicationStep
      groups={groups}
      value={draft}
      onChange={setDraft}
      resumeFile={resumeFile}
      onResumeFile={setResumeFile}
      lead="ข้อมูลจากใบสมัครของคุณเติมให้แล้ว กรอกเฉพาะส่วนที่ยังขาด"
      backLabel="ออก"
      doneLabel={busy ? 'กำลังบันทึก' : 'บันทึกและเลือกภาค'}
      onBack={() => !busy && onBack()}
      onMood={onMood}
      onNext={() => void finish()}
    />
  )
}

