import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { DatePicker } from '../components/DatePicker'
import { Chips } from '../components/Chips'
import { SearchableSelect } from '../components/SearchableSelect'
import {
  EDUCATION,
  EXEMPT,
  GENDERS,
  GROUP_LABEL,
  MARITAL,
  MILITARY,
  SHIRT_SIZES,
  YEARS,
  ageFromBirth,
  checkResume,
  realEmail,
  validateGroup,
  type Application,
  type Group,
} from '../application'
import type { EventDef } from '../events'
import { UNIVERSITIES } from '../data'
import type { Stage } from '../components/Illustration'
import { loadLocations } from '../locations'

type Props = {
  /** which parts of the form to show, in order */
  groups: Group[]
  event?: EventDef
  lead?: string
  backLabel?: string
  doneLabel?: string
  value: Application
  onChange: (a: Application) => void
  resumeFile: File | null
  onResumeFile: (f: File | null) => void
  onBack: () => void
  onNext: () => void
  /** what the mascot should do now: one face per part, plus short reactions (a miss, a finished part, a good answer); null when the form goes away */
  onMood?: (s: Stage | null) => void
}

type FieldOpts = {
  type?: 'text' | 'number' | 'date' | 'tel'
  select?: string[]
  /** a short list drawn as buttons instead of a drop-down */
  chips?: string[]
  compact?: boolean
  area?: boolean
  readOnly?: boolean
  wide?: boolean
  min?: string
  max?: string
  autoComplete?: string
  /** a text box that suggests these as you type, but keeps whatever is typed */
  suggest?: string[]
  startYear?: number
}

const STAGES: Record<Group, Stage> = {
  job: { mood: 'browse', say: 'อยากทำงานที่ไหนคะ?' },
  personal: { mood: 'shy', say: 'อยากรู้เรื่องของคุณจัง' },
  contact: { mood: 'contact', say: 'ขอช่องทางติดต่อด้วยนะ' },
  education: { mood: 'study', say: 'ตอนนี้เรียนอะไรอยู่หรอคะ?' },
  resume: { mood: 'hope', say: 'ใกล้เสร็จแล้วนะ!' },
}

/** short names for the step bar (the long ones are headings inside each step) */
const STEP_NAME: Record<Group, string> = { job: 'งานที่สมัคร', personal: 'ข้อมูลส่วนตัว', contact: 'ติดต่อ', education: 'การศึกษา', resume: 'เรซูเม่' }
const STEP_NOTE: Record<Group, string> = {
  job: 'เลือกพื้นที่ที่สะดวกทำงาน',
  personal: 'ใช้ประกอบการสัมภาษณ์และเตรียมไซส์เสื้อ',
  contact: 'สถานะและช่องทางที่ HR ใช้ติดต่อคุณ',
  education: 'บอกเราว่าตอนนี้คุณเรียนอะไรอยู่',
  resume: 'แนบเรซูเม่ได้ถ้ามี แล้วยืนยันการให้ข้อมูล',
}

const REACTIONS = {
  oops: { mood: 'oops', say: 'กรอกให้ครบนะ' },
  happy: { mood: 'happy', say: 'เยี่ยมเลย!' },
} satisfies Record<string, Stage>

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function ApplicationStep({ groups: GROUPS, event, lead, backLabel, doneLabel, value: v, onChange, resumeFile, onResumeFile, onBack, onNext, onMood }: Props) {
  const [idx, setIdx] = useState(0)
  /** the furthest step reached: the steps before it show as done, even after going back to look at one */
  const [furthest, setFurthest] = useState(0)
  const [todayIso] = useState(() => iso(new Date()))
  const [fileErr, setFileErr] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [places, setPlaces] = useState<Record<string, string[]> | null>(null)
  const controls = useAnimationControls()
  const top = useRef<HTMLDivElement>(null)
  const group = GROUPS[Math.min(idx, GROUPS.length - 1)]

  // the mascot: each part has its own face; a reaction shows for a moment, then the part's face returns
  const moodRef = useRef(onMood)
  const groupRef = useRef(group)
  const reacting = useRef(0)
  useEffect(() => {
    moodRef.current = onMood
    groupRef.current = group
  })
  const react = (kind: keyof typeof REACTIONS) => {
    window.clearTimeout(reacting.current)
    moodRef.current?.(REACTIONS[kind])
    reacting.current = window.setTimeout(() => {
      reacting.current = 0
      moodRef.current?.(STAGES[groupRef.current])
    }, kind === 'oops' ? 2400 : 1500)
  }
  useEffect(() => {
    if (!reacting.current) moodRef.current?.(STAGES[group])
  }, [group])
  useEffect(
    () => () => {
      window.clearTimeout(reacting.current)
      moodRef.current?.(null)
    },
    [],
  )

  useEffect(() => {
    let live = true
    void loadLocations().then((p) => live && setPlaces(p))
    return () => {
      live = false
    }
  }, [])

  const set = <K extends keyof Application>(key: K, val: Application[K]) => {
    const next: Application = { ...v, [key]: val }
    if (key === 'birthdate') next.age = ageFromBirth(val as string)
    if (key === 'military' && val !== EXEMPT) next.militaryReason = ''
    onChange(next)
    if (errors[key as string]) setErrors(({ [key as string]: _drop, ...rest }) => rest)
  }

  const field = (key: keyof Application, label: string, o: FieldOpts = {}) => {
    const err = errors[key as string]
    const val = String(v[key] ?? '')
    if (o.type === 'date') {
      return (
        <DatePicker
          key={key}
          label={label}
          value={val}
          min={o.min}
          max={o.max}
          startYear={o.startYear}
          wide={o.wide}
          error={err}
          onChange={(x) => set(key, x as never)}
        />
      )
    }
    if (o.suggest) {
      return (
        <SearchableSelect
          key={key}
          label={label}
          value={val}
          options={o.suggest}
          free
          wide={o.wide}
          error={err}
          onChange={(x) => set(key, x as never)}
        />
      )
    }
    if (o.chips) {
      return <Chips key={key} label={label} value={val} options={o.chips} compact={o.compact} error={err} onChange={(x) => set(key, x as never)} />
    }
    if (o.select) {
      return (
        <SearchableSelect
          key={key}
          label={label}
          value={val}
          options={o.select}
          searchable={false}
          wide={o.wide}
          error={err}
          onChange={(x) => set(key, x as never)}
        />
      )
    }
    const common = {
      value: val,
      disabled: false,
      'aria-invalid': !!err,
      onChange: (e: { target: { value: string } }) => set(key, e.target.value as never),
    }
    return (
      <div key={key} className={`field ${val ? 'filled' : ''} ${o.wide ? 'wide' : ''} ${err ? 'bad' : ''}`}>
        {o.area ? (
          <textarea {...common} placeholder=" " rows={3} />
        ) : (
          <input
            {...common}
            type={o.type ?? 'text'}
            inputMode={o.type === 'number' ? 'decimal' : o.type === 'tel' ? 'tel' : undefined}
            autoComplete={o.autoComplete ?? 'off'}
            readOnly={o.readOnly}
            min={o.min}
            max={o.max}
            placeholder=" "
          />
        )}
        <span className="field-label">{label}</span>
        <span className="field-line" />
        {err && <small className="field-err">{err}</small>}
      </div>
    )
  }

  const chooseFile = (f: File | null) => {
    if (!f) return
    const problem = checkResume(f)
    setFileErr(problem)
    if (problem) return // a wrong file never replaces a good one already attached
    onResumeFile(f)
    onChange({ ...v, resume: { name: f.name, size: f.size } })
    react('happy')
  }

  const section = (title: string) => (
    <p key={title} className="app-sec">
      {title}
    </p>
  )

  const next = () => {
    const found = validateGroup(group, v)
    setErrors(found)
    if (Object.keys(found).length) {
      void controls.start({ x: [0, -10, 9, -6, 4, 0], transition: { duration: 0.4 } })
      react('oops')
      return
    }
    if (idx === GROUPS.length - 1) return onNext()
    setIdx(idx + 1)
    setFurthest((f) => Math.max(f, idx + 1))
    top.current?.scrollIntoView({ block: 'nearest' })
  }

  /** the step bar: back is always free; forward only when every step on the way is filled in right, otherwise it stops at the first one that is not */
  const goTo = (target: number) => {
    if (target === idx) return
    if (target < idx) {
      setErrors({})
      setIdx(target)
      return
    }
    for (let i = idx; i < target; i++) {
      const found = validateGroup(GROUPS[i], v)
      if (Object.keys(found).length) {
        setIdx(i)
        setErrors(found)
        void controls.start({ x: [0, -10, 9, -6, 4, 0], transition: { duration: 0.4 } })
        react('oops')
        return
      }
    }
    setErrors({})
    setIdx(target)
    setFurthest((f) => Math.max(f, target))
    top.current?.scrollIntoView({ block: 'nearest' })
  }

  const back = () => {
    setErrors({})
    if (idx === 0) return onBack()
    setIdx(idx - 1)
  }

  const provinces = places ? Object.keys(places) : []
  const PROVINCE_KEYS = ['preferredProvince', 'preferredProvince2', 'preferredProvince3'] as const

  return (
    <motion.div className="appstep" ref={top} animate={controls}>
      <p className="card-lead">
        กรอกใบสมัคร
        <br />
        <span className="muted">{lead ?? 'ข้อมูลนี้ส่งให้ HR ใช้ประกอบการสัมภาษณ์เท่านั้น'}</span>
      </p>

      {GROUPS.length > 1 && (
        <ol className="app-steps" aria-label="ขั้นตอนการกรอกใบสมัคร">
          {GROUPS.map((g, i) => (
            <li key={g} className={i === idx ? 'on' : i < furthest ? 'done' : ''}>
              <button
                type="button"
                className="app-step-dot"
                aria-current={i === idx ? 'step' : undefined}
                aria-label={`ขั้นที่ ${i + 1} ${STEP_NAME[g]}`}
                onClick={() => goTo(i)}
              >
                {i !== idx && i < furthest ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                ) : (
                  i + 1
                )}
              </button>
            </li>
          ))}
        </ol>
      )}

      <header className="app-head">
        {GROUPS.length > 1 && (
          <span className="app-head-eyebrow">
            ขั้นที่ {idx + 1} จาก {GROUPS.length}
          </span>
        )}
        <h2>{GROUP_LABEL[group]}</h2>
        <p>{STEP_NOTE[group]}</p>
      </header>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={group}
          className="fields two"
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.18 }}
        >
          {group === 'job' && (
            <>
              {event && (
                <div className="app-region wide">
                  <span>ภาคที่สมัคร</span>
                  <b>{v.positionType || event.name}</b>
                </div>
              )}
              {section('จังหวัดที่สะดวกปฏิบัติงาน')}
              <p className="app-hint wide">เลือกได้สูงสุด 3 จังหวัด เรียงจากที่สะดวกที่สุด (จังหวัดแรกต้องเลือก)</p>
              <div className="app-ranks wide">
                {PROVINCE_KEYS.map((k, i) => (
                  <div className="app-rank" key={k}>
                    <span className={`app-rank-no ${v[k] ? 'on' : ''}`} aria-hidden>
                      {i + 1}
                    </span>
                    <div className="app-rank-sel">
                      <SearchableSelect
                        label={i === 0 ? 'จังหวัดที่สะดวกที่สุด' : `จังหวัดสำรองที่ ${i} (ไม่บังคับ)`}
                        value={v[k] ?? ''}
                        options={provinces.filter((p) => !PROVINCE_KEYS.some((o) => o !== k && v[o] === p))}
                        disabled={!places}
                        wide
                        onChange={(p) => set(k, p)}
                        error={errors[k]}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {group === 'personal' && (
            <>
              {section('ข้อมูลทั่วไป')}
              {field('fullname', 'ชื่อ-นามสกุล', { wide: true, autoComplete: 'name' })}
              {field('nickname', 'ชื่อเล่น')}
              {field('nationality', 'สัญชาติ')}
              {field('gender', 'เพศ', { chips: GENDERS })}
              {field('birthdate', 'วันเกิด', { type: 'date', max: todayIso, startYear: Number(todayIso.slice(0, 4)) - 22 })}
              <div className="field filled float">
                <input value={v.age === null ? '' : String(v.age)} readOnly placeholder=" " aria-label="อายุ (ปี)" />
                <span className="field-label">อายุ (ปี)</span>
                <span className="field-line" />
              </div>
              {/* checked against HR's applicant sheet at sign-in, so it cannot change here */}
              <div className="field filled float wide">
                <input value={v.nationalId} readOnly placeholder=" " aria-label="เลขบัตรประชาชน 13 หลัก" />
                <span className="field-label">เลขบัตรประชาชน 13 หลัก (ใช้ตรวจสอบรายชื่อ แก้ไขไม่ได้)</span>
                <span className="field-line" />
              </div>

              {section('รูปร่างและไซส์เสื้อ')}
              {field('weight', 'น้ำหนัก (กก.)', { type: 'number', min: '20', max: '300' })}
              {field('height', 'ส่วนสูง (ซม.)', { type: 'number', min: '100', max: '250' })}
              {field('shirtSize', 'ไซส์เสื้อ', { chips: SHIRT_SIZES, compact: true })}

            </>
          )}

          {group === 'contact' && (
            <>
              {/* first and loudest: a wrong address here means no way into the interview */}
              <div className={`mail-key wide ${errors.meetEmail ? 'bad' : ''}`}>
                <p className="mail-key-head">
                  <b>อีเมลสำหรับเข้าห้องสัมภาษณ์</b>
                  <span>สำคัญมาก</span>
                </p>
                <p className="mail-key-why" id="mail-key-why">
                  คำเชิญ Google Meet จะส่งไปที่อีเมลนี้ ถ้าพิมพ์ผิด คุณอาจเข้าสัมภาษณ์ไม่ได้ ควรใช้บัญชี Google ที่ล็อกอินอยู่ในเครื่องที่จะใช้สัมภาษณ์
                </p>
                <div className={`field ${(v.meetEmail ?? realEmail(v.email)) ? 'filled' : ''} ${errors.meetEmail ? 'bad' : ''}`}>
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={v.meetEmail ?? realEmail(v.email)}
                    onChange={(e) => set('meetEmail', e.target.value)}
                    aria-label="อีเมลสำหรับเข้าห้องสัมภาษณ์"
                    aria-describedby="mail-key-why"
                    aria-invalid={!!errors.meetEmail}
                    placeholder=" "
                  />
                  <span className="field-label">อีเมล</span>
                  <span className="field-line" />
                  {errors.meetEmail && <small className="field-err">{errors.meetEmail}</small>}
                </div>
              </div>

              {section('สถานะ')}
              {field('maritalStatus', 'สถานภาพ', { chips: MARITAL })}
              {field('military', 'สถานะทางทหาร', { chips: MILITARY })}
              {v.military === EXEMPT && field('militaryReason', 'ได้รับการยกเว้นเนื่องจาก', { wide: true })}

              {section('ช่องทางติดต่อ')}
              {field('currentAddress', 'ที่อยู่ปัจจุบัน', { area: true, wide: true })}
              {field('phone', 'เบอร์โทร', { type: 'tel', autoComplete: 'tel' })}
              {field('lineId', 'Line ID')}
            </>
          )}

          {group === 'education' && (
            <>
              {field('highestEducation', 'ระดับการศึกษาที่กำลังศึกษา', { chips: EDUCATION })}
              {field('institution', 'สถาบันการศึกษา', { wide: true, suggest: UNIVERSITIES })}
              {field('major', 'สาขาวิชา', { wide: true })}
              {field('studyYear', 'ชั้นปี', { chips: YEARS, compact: true })}

            </>
          )}

          {group === 'resume' && (
            <>
              <label
                className={`app-drop wide ${resumeFile ? 'has' : ''} ${dragging ? 'drag' : ''} ${fileErr ? 'bad' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragging(true)
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragging(false)
                  chooseFile(e.dataTransfer.files?.[0] ?? null)
                }}
              >
                <input
                  type="file"
                  className="app-drop-input"
                  accept="application/pdf,.pdf"
                  onChange={(e) => {
                    chooseFile(e.target.files?.[0] ?? null)
                    e.target.value = ''
                  }}
                />
                <svg className="app-drop-ic" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                  <path d="M14 3v5h5M12 17v-5m0 0-2.2 2.2M12 12l2.2 2.2" />
                </svg>
                <span className="app-drop-main">{resumeFile ? resumeFile.name : 'แนบเรซูเม่ (PDF)'}</span>
                <span className="app-drop-sub">
                  {resumeFile ? 'กดที่กล่องนี้เพื่อเปลี่ยนไฟล์' : 'กดที่กล่องนี้ หรือลากไฟล์มาวาง'} · ไม่เกิน 5MB
                </span>
                {resumeFile && (
                  <button
                    type="button"
                    className="link-btn danger"
                    onClick={(e) => {
                      e.preventDefault()
                      onResumeFile(null)
                      setFileErr(null)
                      onChange({ ...v, resume: undefined })
                    }}
                  >
                    นำออก
                  </button>
                )}
                <small>ไม่บังคับ · ถ้าไม่แนบ ระบบจะสร้างใบสมัครเป็น PDF จากข้อมูลที่กรอกให้</small>
                {fileErr && <small className="field-err">{fileErr}</small>}
              </label>

              <label className={`app-consent wide ${v.pdpa ? 'on' : ''} ${errors.pdpa ? 'bad' : ''}`}>
                <input
                  type="checkbox"
                  checked={v.pdpa}
                  onChange={(e) => {
                    set('pdpa', e.target.checked)
                    if (e.target.checked) react('happy')
                  }}
                />
                <span className="app-consent-box" aria-hidden>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                </span>
                <span className="app-consent-text">
                  <b>ความยินยอมข้อมูลส่วนบุคคล (PDPA)</b>
                  <span>
                    ข้าพเจ้ายินยอมให้ COM7 เก็บ ใช้ และเปิดเผยข้อมูลส่วนบุคคลตามที่กรอกไว้ เพื่อการพิจารณารับสมัครงาน
                    ตาม พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล
                  </span>
                </span>
              </label>
              {errors.pdpa && <small className="field-err wide">{errors.pdpa}</small>}
            </>
          )}
        </motion.div>
      </AnimatePresence>

      {event && (
        <p className="muted" style={{ margin: '12px 0 0', fontSize: 14 }}>
          สมัครภาค {event.name}
        </p>
      )}

      <div className="actions">
        <button type="button" className="link-btn" onClick={back}>
          {idx === 0 ? (backLabel ?? 'เปลี่ยนเวลา') : 'ย้อนกลับ'}
        </button>
        <motion.button type="button" className="btn-brand" onClick={next} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
          <span className="btn-in">{idx === GROUPS.length - 1 ? (doneLabel ?? 'ตรวจสอบและยืนยัน') : 'ถัดไป'}</span>
        </motion.button>
      </div>
    </motion.div>
  )
}
