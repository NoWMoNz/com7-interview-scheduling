import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { addDays, dateKey, formatShort, today } from '../data'
import { BREAK_MINUTES, eventLabel, formatRange, fromIso, rangeDays, sizeOf, toIso, validateEvent, type EventDef, type EventInput } from '../events'
import { createEvent, editEvent, removeEvent, setInterviewers, useStore, type Staff } from '../store'
import { Confirm } from './Confirm'
import { IcClose, IcEdit, IcPlus, IcTrash } from './icons'
import { useScrollToSpot } from './SpotBar'
import type { Spot } from './insights'
import { REGIONS, formatStamp } from './labels'
import { InterviewerPicker } from './InterviewerPicker'
import { AdmDate, AdmSuggest, AdmTime } from './Pickers'
import { worksOn } from '../regions'
import { fitsBu, BUS, buLabel, buOfText, type BuOrAny } from '../../supabase/functions/_shared/bu'

type Props = {
  store: ReturnType<typeof useStore>
  toast: (t: string) => void
  /** the event the helper pointed at: highlighted, and scrolled into view */
  spot?: Spot | null
  /** who is signed in: their name goes on every edit */
  editor: string
}

type Editing = { mode: 'add' } | { mode: 'edit'; ev: EventDef } | null

export function EventsPage({ store, toast, spot = null, editor }: Props) {
  const [editing, setEditing] = useState<Editing>(null)
  useScrollToSpot(spot)
  const [deleting, setDeleting] = useState<EventDef | null>(null)

  const list = [...store.events].sort((a, b) => b.createdAt - a.createdAt)
  const bookedOf = (id: string) => store.bookings.filter((b) => b.eventId === id).length

  return (
    <section className="adm-page">
      <header className="adm-head">
        <div>
          <h1>อีเวนต์</h1>
        </div>
        <button className="adm-btn primary" onClick={() => setEditing({ mode: 'add' })}>
          <IcPlus width={18} height={18} />
          สร้างอีเวนต์
        </button>
      </header>

      {list.length === 0 ? (
        <div className="adm-panel">
          <div className="adm-empty">
            <strong>ยังไม่มีอีเวนต์</strong>
          </div>
        </div>
      ) : (
        <ul className="adm-evgrid">
          {list.map((ev) => {
            const booked = bookedOf(ev.id)
            const { seats, perDay, days } = sizeOf(ev)
            const pct = seats > 0 ? Math.min(100, Math.round((booked / seats) * 100)) : 0
            const last = ev.edits?.at(-1)
            return (
              <li
                key={ev.id}
                className={`adm-ev ${ev.active ? '' : 'off'} ${spot?.eventIds?.includes(ev.id) ? 'spot' : ''}`}
                data-spot={spot?.eventIds?.includes(ev.id) ? '' : undefined}
              >
                <header className="adm-ev-head">
                  <div className="adm-ev-title">
                    <h2>{eventLabel(ev)}</h2>
                    <p>{last ? `แก้ไขล่าสุดโดย ${last.by} · ${formatStamp(last.at)}` : `สร้างเมื่อ ${formatStamp(ev.createdAt)}`}</p>
                  </div>
                  <div className="adm-ev-switch">
                    <button
                      role="switch"
                      aria-checked={ev.active}
                      aria-label={`${ev.active ? 'ปิด' : 'เปิด'}อีเวนต์ ${eventLabel(ev)}`}
                      className={`adm-switch ${ev.active ? 'on' : ''}`}
                      onClick={() => {
                        editEvent(ev.id, { active: !ev.active }, { by: editor, reason: ev.active ? 'ปิดอีเวนต์ ซ่อนจากผู้สมัคร' : 'เปิดอีเวนต์ให้ผู้สมัครเห็น' })
                        toast(ev.active ? `ปิดอีเวนต์ ${eventLabel(ev)} แล้ว ผู้สมัครจะไม่เห็น` : `เปิดอีเวนต์ ${eventLabel(ev)} แล้ว`)
                      }}
                    >
                      <span />
                    </button>
                    <small>{ev.active ? 'เปิดให้ผู้สมัครเห็น' : 'ซ่อนอยู่'}</small>
                  </div>
                </header>

                {/* the interview days as a short line: first day, last day */}
                <div className="adm-ev-route">
                  <span className="adm-ev-stop">
                    <small>สัมภาษณ์วันแรก</small>
                    <strong>{formatShort(fromIso(ev.interviewFrom))}</strong>
                  </span>
                  <span className="adm-ev-track" aria-hidden />
                  <span className="adm-ev-stop end">
                    <small>วันสุดท้าย</small>
                    <strong>{formatShort(fromIso(ev.interviewTo))}</strong>
                  </span>
                </div>

                <dl className="adm-ev-facts">
                  <div>
                    <dt>เวลา</dt>
                    <dd>
                      {ev.dayStart}–{ev.dayEnd} · {ev.minutes} นาที{ev.capacity > 1 ? ` · ${ev.capacity} คน/คิว` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt>เปิดจอง</dt>
                    <dd>{formatRange(ev.bookFrom, ev.bookUntil)}</dd>
                  </div>
                </dl>

                <div className="adm-ev-seats">
                  <div className="adm-ev-seats-top">
                    <span>คิวที่จอง</span>
                    <strong className="adm-mono">
                      {booked} / {seats}
                    </strong>
                  </div>
                  <span className="adm-bar" aria-hidden>
                    <i style={{ width: `${pct}%` }} />
                  </span>
                  <small>
                    {days} วัน × {perDay} คิว
                  </small>
                </div>

                <footer className="adm-ev-actions">
                  <button className="adm-ghost" onClick={() => setEditing({ mode: 'edit', ev })}>
                    <IcEdit width={16} height={16} />
                    แก้ไข
                  </button>
                  <button
                    className="adm-ghost danger"
                    disabled={booked > 0}
                    title={booked > 0 ? 'มีคนจองแล้ว ปิดอีเวนต์แทนการลบ' : undefined}
                    onClick={() => setDeleting(ev)}
                  >
                    <IcTrash width={16} height={16} />
                    ลบ
                  </button>
                  {booked > 0 && <small className="adm-hint">มีคนจองแล้ว ลบไม่ได้ · ปิดอีเวนต์แทน</small>}
                </footer>
              </li>
            )
          })}
        </ul>
      )}

      <EventDrawer
        editing={editing}
        staff={store.staff}
        interviewers={store.interviewers}
        bookedOf={bookedOf}
        editor={editor}
        onClose={() => setEditing(null)}
        onSaved={(msg) => {
          setEditing(null)
          toast(msg)
        }}
      />

      <Confirm
        open={!!deleting}
        danger
        title={`ลบอีเวนต์ ${deleting ? eventLabel(deleting) : ''}?`}
        confirmLabel="ลบอีเวนต์"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            toast(removeEvent(deleting.id) ? `ลบอีเวนต์ ${eventLabel(deleting)} แล้ว` : 'ลบไม่ได้ เพราะมีคนจองคิวแล้ว')
          }
          setDeleting(null)
        }}
      >
        ลบแล้วย้อนกลับไม่ได้ ถ้าแค่อยากให้ผู้สมัครเลิกเห็น ให้ปิดสวิตช์สถานะแทน
      </Confirm>
    </section>
  )
}

function EventDrawer({
  editing,
  staff,
  interviewers,
  bookedOf,
  editor,
  onClose,
  onSaved,
}: {
  editing: Editing
  staff: Staff[]
  interviewers: Map<string, string[]>
  bookedOf: (id: string) => number
  editor: string
  onClose: () => void
  onSaved: (msg: string) => void
}) {
  useEffect(() => {
    if (!editing) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, onClose])

  return (
    <AnimatePresence>
      {editing && (
        <>
          <motion.div className="adm-scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.aside
            className="adm-drawer wide"
            role="dialog"
            aria-modal="true"
            aria-label={editing.mode === 'add' ? 'สร้างอีเวนต์' : 'แก้ไขอีเวนต์'}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 36 }}
          >
            <EventForm
              key={editing.mode === 'edit' ? editing.ev.id : '+'}
              editing={editing}
              staff={staff}
              picked={editing.mode === 'edit' ? (interviewers.get(editing.ev.id) ?? []) : []}
              booked={editing.mode === 'edit' ? bookedOf(editing.ev.id) : 0}
              editor={editor}
              onClose={onClose}
              onSaved={onSaved}
            />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

/** the form keeps everything as text, exactly what the inputs hold */
const BU_NAMES = BUS.map((b) => b.label)

type Form = {
  name: string
  bu: BuOrAny
  bookFrom: string
  bookUntil: string
  interviewFrom: string
  interviewTo: string
  dayStart: string
  dayEnd: string
  lunch: boolean
  minutes: string
  capacity: string
  active: boolean
  closedDays: string[]
}

function initialForm(ev: EventDef | null): Form {
  if (ev) {
    return {
      name: ev.name,
      bu: ev.bu,
      bookFrom: ev.bookFrom,
      bookUntil: ev.bookUntil,
      interviewFrom: ev.interviewFrom,
      interviewTo: ev.interviewTo,
      dayStart: ev.dayStart,
      dayEnd: ev.dayEnd,
      lunch: ev.lunch,
      minutes: String(ev.minutes),
      capacity: String(ev.capacity),
      active: ev.active,
      closedDays: ev.closedDays,
    }
  }
  const iso = (n: number) => toIso(addDays(today(), n))
  return {
    name: '',
    bu: '',
    bookFrom: iso(0),
    bookUntil: iso(14),
    interviewFrom: iso(3),
    interviewTo: iso(14),
    dayStart: '09:00',
    dayEnd: '17:00',
    lunch: true,
    minutes: '45',
    capacity: '1',
    active: true,
    closedDays: [],
  }
}

function toInput(f: Form): EventInput {
  return {
    name: f.name,
    bu: f.bu,
    bookFrom: f.bookFrom,
    bookUntil: f.bookUntil,
    interviewFrom: f.interviewFrom,
    interviewTo: f.interviewTo,
    dayStart: f.dayStart,
    dayEnd: f.dayEnd,
    lunch: f.lunch,
    minutes: Number(f.minutes),
    capacity: Number(f.capacity),
    active: f.active,
    closedDays: f.closedDays,
  }
}

function EventForm({
  editing,
  staff,
  picked,
  booked,
  editor,
  onClose,
  onSaved,
}: {
  editing: Exclude<Editing, null>
  staff: Staff[]
  /** the staff already chosen as this region's interviewers */
  picked: string[]
  booked: number
  editor: string
  onClose: () => void
  onSaved: (msg: string) => void
}) {
  const orig = editing.mode === 'edit' ? editing.ev : null
  const [f, setF] = useState<Form>(() => initialForm(orig))
  // what the BU box holds; f.bu is the BU it names, '' while it names none
  const [buText, setBuText] = useState(() => buLabel(orig?.bu ?? ''))
  const [chosen, setWho] = useState<string[]>(picked)
  const [err, setErr] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [now] = useState(() => Date.now())
  const first = useRef<HTMLInputElement>(null)

  useEffect(() => first.current?.focus(), [])

  // the interviewers of this region and BU; nobody until both are chosen
  const regionMates = (at: Pick<Form, 'name' | 'bu'>) => (at.bu ? staff.filter((s) => s.role === 'manager' && worksOn(s, at)).map((s) => s.userId) : [])
  // a new event starts with those interviewers until HR changes the list by hand
  const pickedByHand = useRef(false)

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setF((s) => ({ ...s, [key]: value }))
    setErr(null)
    if ((key === 'name' || key === 'bu') && !orig && !pickedByHand.current) setWho(regionMates({ ...f, [key]: value }))
    // an existing event moved to the other BU: its interviewers there take over from the ones who no longer fit
    if (key === 'bu' && orig && value && value !== orig.bu) {
      const others = regionMates({ ...f, bu: value as Form['bu'] })
      setWho((w) => [...w, ...others.filter((id) => !w.includes(id))])
    }
  }

  // only this BU's interviewers can be on the event (the database refuses the rest); picks of the other BU are kept
  // aside while the form is open, so switching the BU back brings them back
  const fitting = staff.filter((s) => fitsBu(s.bu, f.bu))
  const who = chosen.filter((id) => fitting.some((s) => s.userId === id))

  const mates = regionMates(f)
  const missing = mates.filter((id) => !who.includes(id))

  const input = toInput(f)
  const days = rangeDays(input)
  const size = sizeOf(input)

  const toggleDay = (key: string) =>
    set('closedDays', f.closedDays.includes(key) ? f.closedDays.filter((k) => k !== key) : [...f.closedDays, key])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (f.name.trim() && buText.trim() && !f.bu) return setErr(`ไม่มี BU ชื่อนี้ เลือก ${BU_NAMES.join(' หรือ ')}`)
    const problem = validateEvent(input)
    if (problem) return setErr(problem)
    if (orig && !reason.trim()) return setErr('กรุณาระบุเหตุผลที่แก้ไข')
    // keep only closed days that are still inside the interview dates
    const inRange = new Set(days.map(dateKey))
    const clean: EventInput = {
      ...input,
      name: input.name.trim(),
      closedDays: input.closedDays.filter((k) => inRange.has(k)),
    }
    if (orig) {
      editEvent(orig.id, clean, { by: editor, reason: reason.trim() })
      void setInterviewers(orig.id, who)
      onSaved(`บันทึกอีเวนต์ ${eventLabel(clean)} แล้ว`)
    } else {
      const made = createEvent(clean)
      void setInterviewers(made.id, who)
      onSaved(`สร้างอีเวนต์ ${eventLabel(clean)} แล้ว`)
    }
  }


  const field = (label: string, key: 'bookFrom' | 'bookUntil' | 'interviewFrom' | 'interviewTo' | 'dayStart' | 'dayEnd' | 'minutes' | 'capacity', type: 'date' | 'time' | 'number', extra: { min?: number; max?: number; suffix?: string } = {}) => {
    if (type === 'date' || type === 'time') {
      // our own calendar and time list: the browser's cannot be styled to match
      return (
        <div className="adm-input">
          <span>{label}</span>
          {type === 'date' ? (
            <AdmDate label={label} value={f[key]} onChange={(v) => set(key, v)} />
          ) : (
            <AdmTime label={label} value={f[key]} onChange={(v) => set(key, v)} />
          )}
        </div>
      )
    }
    return (
      <label className="adm-input">
        <span>{label}</span>
        <span className="adm-suffix">
          <input type={type} value={f[key]} onChange={(e) => set(key, e.target.value)} min={extra.min} max={extra.max} inputMode="numeric" />
          {extra.suffix && <em>{extra.suffix}</em>}
        </span>
      </label>
    )
  }

  return (
    <form className="adm-drawer-in" onSubmit={submit} noValidate>
      <header className="adm-drawer-head">
        <div>
          <h2>{orig ? `แก้ไข ${eventLabel(orig)}` : 'สร้างอีเวนต์'}</h2>
          <span className="adm-dim">ผู้สมัครเลือกภาคและ BU ก่อน แล้วค่อยเลือกวันและเวลา</span>
        </div>
        <button type="button" className="adm-icon" onClick={onClose} aria-label="ปิด">
          <IcClose width={18} height={18} />
        </button>
      </header>

      <div className="adm-form">
        <div className="adm-two">
          <div className="adm-input">
            <span>ภาค</span>
            <AdmSuggest label="ภาค" inputRef={first} value={f.name} onChange={(v) => set('name', v)} options={REGIONS} placeholder="เช่น ภาคเหนือ" />
          </div>
          <div className="adm-input">
            <span>BU</span>
            <AdmSuggest
              label="BU"
              value={buText}
              onChange={(v) => {
                setBuText(v)
                set('bu', buOfText(v))
              }}
              options={BU_NAMES}
              placeholder="เช่น iCare"
            />
          </div>
        </div>

        <fieldset className="adm-fs">
          <legend>เปิดให้ผู้สมัครจอง</legend>
          <div className="adm-two">
            {field('ตั้งแต่วันที่', 'bookFrom', 'date')}
            {field('ถึงวันที่', 'bookUntil', 'date')}
          </div>
        </fieldset>

        <fieldset className="adm-fs">
          <legend>วันและเวลาสัมภาษณ์ (จันทร์–ศุกร์)</legend>
          <div className="adm-two">
            {field('วันแรก', 'interviewFrom', 'date')}
            {field('วันสุดท้าย', 'interviewTo', 'date')}
          </div>
          <div className="adm-two">
            {field('เวลาเริ่มของแต่ละวัน', 'dayStart', 'time')}
            {field('เวลาเลิก', 'dayEnd', 'time')}
          </div>
          <div className="adm-two">
            {field('นาทีต่อคิว', 'minutes', 'number', { min: 10, max: 180, suffix: 'นาที' })}
            {field('จำนวนคนต่อคิว', 'capacity', 'number', { min: 1, max: 20, suffix: 'คน' })}
          </div>
          <label className="adm-check">
            <input type="checkbox" checked={f.lunch} onChange={(e) => set('lunch', e.target.checked)} />
            <span>พักเที่ยง 12:00–13:00 (ไม่มีคิวช่วงนี้)</span>
          </label>

          <p className={`adm-preview ${size.perDay > 0 && size.days > 0 ? '' : 'off'}`} aria-live="polite">
            {size.perDay > 0 && size.days > 0
              ? `ระบบจะสร้าง ${size.perDay} คิวต่อวัน (พักระหว่างคิว ${BREAK_MINUTES} นาที) ·${size.days} วันสัมภาษณ์ · รวม ${size.seats} ที่นั่ง`
              : 'กรอกวันและเวลาให้ครบ แล้วระบบจะบอกว่าสร้างได้กี่คิว'}
          </p>
        </fieldset>

        {days.length > 0 && (
          <fieldset className="adm-fs">
            <legend>ปิดบางวัน (วันหยุดพิเศษ)</legend>
            <div className="adm-daychips">
              {days.map((d) => {
                const key = dateKey(d)
                const closed = f.closedDays.includes(key)
                return (
                  <button
                    type="button"
                    key={key}
                    className={`adm-chip ${closed ? 'closed' : ''}`}
                    aria-pressed={closed}
                    onClick={() => toggleDay(key)}
                  >
                    {formatShort(d)}
                  </button>
                )
              })}
            </div>
            <small className="adm-dim">กดวันที่ที่ไม่สัมภาษณ์ ผู้สมัครจะจองวันนั้นไม่ได้ คิวที่จองไว้แล้วยังอยู่</small>
          </fieldset>
        )}

        <fieldset className="adm-fs">
          <legend>ผู้สัมภาษณ์ของอีเวนต์นี้</legend>
          <small className="adm-dim">ทุกคนที่เลือกจะได้รับเชิญเข้าทุกนัดสัมภาษณ์ของอีเวนต์นี้ นัดจะขึ้นใน Google Calendar ของเขาพร้อมลิงก์ห้อง</small>
          {missing.length > 0 && (
            <button
              type="button"
              className="adm-link"
              onClick={() => {
                pickedByHand.current = true
                setWho([...chosen, ...missing])
              }}
            >
              เพิ่มผู้สัมภาษณ์ {eventLabel({ name: f.name.trim(), bu: f.bu })} ที่ยังไม่ได้เลือก ({missing.length} คน)
            </button>
          )}
          <InterviewerPicker
            staff={fitting}
            bu={f.bu}
            value={who}
            onChange={(ids) => {
              pickedByHand.current = true
              setWho([...ids, ...chosen.filter((id) => !who.includes(id))])
            }}
          />
        </fieldset>

        <label className="adm-check">
          <input type="checkbox" checked={f.active} onChange={(e) => set('active', e.target.checked)} />
          <span>เปิดให้ผู้สมัครเห็นอีเวนต์นี้</span>
        </label>

        {orig && (
          <fieldset className="adm-fs">
            <legend>บันทึกการแก้ไข</legend>
            <dl className="adm-dl">
              <dt>ผู้แก้ไข</dt>
              <dd>{editor}</dd>
              <dt>เวลา</dt>
              <dd>{formatStamp(now)}</dd>
            </dl>
            <label className="adm-input">
              <span>เหตุผลที่แก้ไข</span>
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value)
                  setErr(null)
                }}
                placeholder="เช่น เลื่อนวันสัมภาษณ์เพราะติดวันหยุด"
              />
            </label>
            {orig.edits && orig.edits.length > 0 && (
              <ol className="adm-edits">
                {[...orig.edits].reverse().map((x) => (
                  <li key={x.at}>
                    <strong>{x.by}</strong>
                    <small className="adm-dim"> · {formatStamp(x.at)}</small>
                    <span className="adm-block">{x.reason}</span>
                  </li>
                ))}
              </ol>
            )}
          </fieldset>
        )}

        {booked > 0 && (
          <p className="adm-note">
            มีผู้จองแล้ว {booked} คิว การแก้วันเวลาจะไม่ย้ายหรือยกเลิกคิวที่จองไว้ ถ้าตารางใหม่ไม่ตรงกับคิวเดิม ให้แจ้งผู้สมัครเอง
          </p>
        )}
      </div>

      {err && (
        <p className="adm-err" role="alert">
          {err}
        </p>
      )}

      <div className="adm-save">
        <button type="submit" className="btn-brand">
          {orig ? 'บันทึก' : 'สร้างอีเวนต์'}
        </button>
        <button type="button" className="adm-link" onClick={onClose}>
          ยกเลิก
        </button>
      </div>
    </form>
  )
}
