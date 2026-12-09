import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { DatePicker } from '../components/DatePicker'
import { SearchableSelect } from '../components/SearchableSelect'
import {
  EDUCATION,
  EXEMPT,
  GENDERS,
  GROUP_LABEL,
  MARITAL,
  MILITARY,
  ageFromBirth,
  checkResume,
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
  education: { mood: 'think', say: 'เรียนอะไรมาหรอคะ?' },
  experience: { mood: 'focus', say: 'เคยทำงานอะไรมาบ้างหรอ?' },
  resume: { mood: 'hope', say: 'ใกล้เสร็จแล้วนะ!' },
}

const REACTIONS = {
  oops: { mood: 'oops', say: 'กรอกให้ครบนะ' },
  happy: { mood: 'happy', say: 'เยี่ยมเลย!' },
} satisfies Record<string, Stage>

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function ApplicationStep({ groups: GROUPS, event, lead, backLabel, doneLabel, value: v, onChange, resumeFile, onResumeFile, onBack, onNext, onMood }: Props) {
  const [idx, setIdx] = useState(0)
  const [todayIso] = useState(() => iso(new Date()))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [fileErr, setFileErr] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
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
    top.current?.scrollIntoView({ block: 'nearest' })
  }

  const back = () => {
    setErrors({})
    if (idx === 0) return onBack()
    setIdx(idx - 1)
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
        <>
          <div className="app-prog" aria-hidden style={{ gridTemplateColumns: `repeat(${GROUPS.length}, 1fr)` }}>
            {GROUPS.map((g, i) => (
              <i key={g} className={i < idx ? 'done' : i === idx ? 'on' : ''} />
            ))}
          </div>
          <p className="app-prog-cap">
            ส่วนที่ {idx + 1} จาก {GROUPS.length} · {GROUP_LABEL[group]}
          </p>
        </>
      )}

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
              {event && field('positionType', 'ภาค', { readOnly: true, wide: true })}
              <p className="app-hint wide">จังหวัดที่สะดวกปฏิบัติงาน เลือกได้ 3 จังหวัด เรียงจากที่สะดวกที่สุด (จังหวัดแรกต้องเลือก)</p>
              {PROVINCE_KEYS.map((k, i) => (
                <SearchableSelect
                  key={k}
                  label={`จังหวัดที่ ${i + 1}${i > 0 ? ' (ไม่บังคับ)' : ''}`}
                  value={v[k] ?? ''}
                  options={provinces.filter((p) => !PROVINCE_KEYS.some((o) => o !== k && v[o] === p))}
                  disabled={!places}
                  wide={i === 0}
                  onChange={(p) => set(k, p)}
                  error={errors[k]}
                />
              ))}
              {field('expectedSalary', 'เงินเดือนที่คาดหวัง (บาท)', { type: 'number', min: '0' })}
              {field('availableStartDate', 'วันที่เริ่มงานได้', { type: 'date', min: todayIso })}
            </>
          )}

          {group === 'personal' && (
            <>
              {field('fullname', 'ชื่อ-นามสกุล', { wide: true, autoComplete: 'name' })}
              {field('nickname', 'ชื่อเล่น')}
              {field('gender', 'เพศ', { select: GENDERS })}
              {field('birthdate', 'วันเกิด', { type: 'date', max: todayIso, startYear: Number(todayIso.slice(0, 4)) - 22 })}
              <div className="field filled float">
                <input value={v.age === null ? '' : String(v.age)} readOnly placeholder=" " aria-label="อายุ (ปี)" />
                <span className="field-label">อายุ (ปี)</span>
                <span className="field-line" />
              </div>
              {field('weight', 'น้ำหนัก (กก.)', { type: 'number', min: '20', max: '300' })}
              {field('height', 'ส่วนสูง (ซม.)', { type: 'number', min: '100', max: '250' })}
              {field('nationalId', 'เลขบัตรประชาชน 13 หลัก', { wide: true })}
              {field('nationality', 'สัญชาติ')}
              {field('maritalStatus', 'สถานภาพ', { select: MARITAL })}
              {field('military', 'สถานะทางทหาร', { select: MILITARY, wide: v.military !== EXEMPT })}
              {v.military === EXEMPT && field('militaryReason', 'ได้รับการยกเว้นเนื่องจาก')}
              {field('currentAddress', 'ที่อยู่ปัจจุบัน', { area: true, wide: true })}
              {field('phone', 'เบอร์โทร', { type: 'tel', autoComplete: 'tel' })}
              <div className="field filled float">
                <input value={v.email} readOnly placeholder=" " aria-label="อีเมล" />
                <span className="field-label">อีเมล</span>
                <span className="field-line" />
              </div>
              {field('lineId', 'Line ID', { wide: true })}
            </>
          )}

          {group === 'education' && (
            <>
              {field('highestEducation', 'ระดับการศึกษาสูงสุด', { select: EDUCATION, wide: true })}
              {field('institution', 'สถาบันการศึกษา', { wide: true, suggest: UNIVERSITIES })}
              {field('faculty', 'คณะ')}
              {field('major', 'สาขาวิชา')}
            </>
          )}

          {group === 'experience' && (
            <>
              {field('workLocation', 'สถานที่ทำงาน (ล่าสุด หรือฝึกงาน)', { wide: true })}
              {field('workPeriod', 'ระยะเวลาการทำงาน เช่น 1 ปี 3 เดือน')}
              {field('workPosition', 'ตำแหน่ง')}
              {field('workDescription', 'รายละเอียดงาน', { area: true, wide: true })}
              {field('saleExperience', 'ประสบการณ์ด้านการขาย (ปี)', { type: 'number', min: '0', wide: true })}
            </>
          )}

          {group === 'resume' && (
            <>
              <label
                className={`app-drop ${resumeFile ? 'has' : ''} ${dragging ? 'drag' : ''} ${fileErr ? 'bad' : ''}`}
                style={{ gridColumn: '1 / -1' }}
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
              <label className="app-pdpa" style={{ gridColumn: '1 / -1' }}>
                <input type="checkbox" checked={v.pdpa} onChange={(e) => {
                    set('pdpa', e.target.checked)
                    if (e.target.checked) react('happy')
                  }} />
                <span>
                  ข้าพเจ้ายินยอมให้ Comm7 เก็บ ใช้ และเปิดเผยข้อมูลส่วนบุคคลตามที่กรอกไว้ เพื่อการพิจารณารับสมัครงาน
                  (ตาม พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล PDPA)
                </span>
              </label>
              {errors.pdpa && (
                <small className="field-err" style={{ gridColumn: '1 / -1' }}>
                  {errors.pdpa}
                </small>
              )}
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
