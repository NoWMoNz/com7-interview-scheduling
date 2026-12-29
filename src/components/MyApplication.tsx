import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AutoHeight } from './AutoHeight'
import type { Stage } from './Illustration'
import { Calendar, Clock, Copy, Ticket, Video } from './icons'
import { ApplicationStep } from '../steps/ApplicationStep'
import { GROUPS, applicationGroups, type Application } from '../application'
import { WEEKDAYS_TH, MONTHS_TH } from '../data'
import type { EventDef } from '../events'
import { downloadResume, interviewHeld, parseKey, saveApplication, shortLink, uploadResume, type Booking, type Result } from '../store'

type Props = {
  email: string
  booking?: Booking
  event?: EventDef
  /** HR's decision, once announced to this person */
  result?: Result
  application?: Application
  /** the room link; '' while it is still being made */
  meet: string
  meetWaiting: string
  toast: (t: string) => void
  /** from the empty ticket: start choosing a region */
  onChoose: () => void
  onBack: () => void
  /** the face for the part of the form being edited */
  onMood?: (s: Stage | null) => void
}

type Tab = 'job' | 'personal' | 'education' | 'resume'
const TABS: [Tab, string][] = [
  ['job', 'งานที่สมัคร'],
  ['personal', 'ข้อมูลส่วนตัว'],
  ['education', 'การศึกษา'],
  ['resume', 'เรซูเม่'],
]
const GROUP_INDEX: Record<Exclude<Tab, 'resume'>, number> = { job: 0, personal: 1, education: 2 }

const RESULT_LABEL: Record<Result, string> = { pass: 'ผ่านการสัมภาษณ์', fail: 'ยังไม่ผ่านรอบนี้', pending: 'อยู่ระหว่างพิจารณา' }

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

const SWAP = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8, transition: { duration: 0.18 } },
  transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] as const },
}

const Pencil = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" />
    <path d="m13.5 6.500 4 4" />
  </svg>
)

const Pdf = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </svg>
)

export function MyApplication({ email, booking, event, result, application, meet, meetWaiting, toast, onChoose, onBack, onMood }: Props) {
  const [tab, setTab] = useState<Tab>('job')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Application | null>(null)
  const [busy, setBusy] = useState(false)
  // the file already on record shows as a stand-in in the form; only a different file is uploaded
  const [standIn, setStandIn] = useState<File | null>(null)
  const [resumeFile, setResumeFile] = useState<File | null>(null)

  const groups = useMemo(() => (application ? applicationGroups(application) : []), [application])

  const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })

  const startEdit = () => {
    if (!application) return
    const mine = application.resume ? new File([], application.resume.name) : null
    setStandIn(mine)
    setResumeFile(mine)
    setDraft(application)
    setEditing(true)
    toTop()
  }

  /** back to the view; the form stays in memory until its fade-out ends, so it does not collapse while leaving */
  const leaveEdit = (saved: boolean) => {
    setEditing(false)
    toTop()
    if (saved) toast('บันทึกข้อมูลแล้ว')
  }

  const save = async () => {
    if (!draft || busy) return
    setBusy(true)
    if (resumeFile && resumeFile !== standIn && !(await uploadResume(email, resumeFile))) {
      setBusy(false)
      toast('อัปโหลดเรซูเม่ไม่สำเร็จ ลองอีกครั้ง')
      return
    }
    const saved = await saveApplication(email, { ...draft, email })
    setBusy(false)
    if (saved) leaveEdit(true) // otherwise the form stays, with everything typed into it
  }

  const getResume = async () => {
    const blob = await downloadResume(email)
    if (!blob) return toast('เปิดไฟล์ไม่ได้ ลองอีกครั้ง')
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = application?.resume?.name ?? 'resume.pdf'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 4000)
  }

  const copyMeet = () => {
    void navigator.clipboard?.writeText(meet).then(() => toast('คัดลอกลิงก์แล้ว'), () => toast('คัดลอกไม่ได้ ลองเลือกลิงก์แล้วคัดลอกเอง'))
  }

  const editor =
    editing && draft ? (
      <motion.div key="edit" className="card-wrap" {...SWAP}>
        <span className="card-frame" aria-hidden />
        <div className="card">
          <ApplicationStep
            groups={GROUPS}
            event={event}
            lead="แก้ไขข้อมูลที่ HR เห็น แล้วกดบันทึกที่ขั้นสุดท้าย"
            backLabel="ยกเลิก"
            doneLabel={busy ? 'กำลังบันทึก' : 'บันทึก'}
            value={draft}
            onChange={setDraft}
            resumeFile={resumeFile}
            onResumeFile={setResumeFile}
            onBack={() => !busy && leaveEdit(false)}
            onMood={onMood}
            onNext={() => void save()}
          />
        </div>
      </motion.div>
    ) : null

  // where the interview stands, in one line
  const held = booking ? interviewHeld(booking) : false
  const pill = !booking
    ? null
    : result
      ? { text: RESULT_LABEL[result], tone: result === 'pass' ? 'ok' : result === 'fail' ? 'still' : '' }
      : booking.status === 'noshow'
        ? { text: 'ไม่ได้เข้าสัมภาษณ์', tone: 'still' }
        : held
          ? { text: 'สัมภาษณ์แล้ว รอประกาศผล', tone: 'ok' }
          : { text: 'รอสัมภาษณ์', tone: '' }
  const day = booking ? parseKey(booking.date) : null
  const showMeet = !!booking && !held && booking.status !== 'noshow'

  const view = (
    <motion.div key="view" className="mypage inner" {...SWAP}>
      <button type="button" className="back-link" onClick={onBack}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m15 5-7 7 7 7" />
        </svg>
        กลับไปขั้นตอนการจอง
      </button>

      <div className="card-wrap">
        <span className="card-frame" aria-hidden />
        <section className="card tix" aria-label="คิวสัมภาษณ์">
          {booking && event && pill && day ? (
            <>
              <div className="tix-code">
                <span>คิว</span>
                <b>A{String(booking.queue).padStart(2, '0')}</b>
              </div>
              <div className="tix-main">
                <div className="tix-top">
                  <p className="tix-event">{event.name}</p>
                  <span className={`status ${pill.tone}`}>
                    <i className="status-dot" />
                    {pill.text}
                  </span>
                </div>
                <ul className="tix-meta">
                  <li>
                    <Calendar width={18} height={18} />
                    วัน{WEEKDAYS_TH[day.getDay()]}ที่ {day.getDate()} {MONTHS_TH[day.getMonth()]}
                  </li>
                  <li>
                    <Clock width={18} height={18} />
                    {booking.time}–{booking.end} น.
                  </li>
                  {showMeet && (
                    <li className="tix-meet">
                      <Video width={18} height={18} />
                      {meet ? (
                        <>
                          <a href={meet} target="_blank" rel="noreferrer">
                            {shortLink(meet)}
                          </a>
                          <button type="button" className="icon-btn" onClick={copyMeet} aria-label="คัดลอกลิงก์">
                            <Copy width={15} height={15} />
                          </button>
                        </>
                      ) : (
                        <span className="muted">{meetWaiting}</span>
                      )}
                    </li>
                  )}
                </ul>
              </div>
            </>
          ) : (
            <>
              <div className="tix-code none">
                <Ticket width={34} height={34} />
              </div>
              <div className="tix-main">
                <p className="tix-event">ยังไม่ได้จองคิวสัมภาษณ์</p>
                <p className="muted tix-sub">เลือกภาค วัน และเวลาที่สะดวก ใช้เวลาไม่ถึงนาที</p>
                <div>
                  <motion.button type="button" className="btn-brand sm" whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} onClick={onChoose}>
                    เลือกภาคและจองคิว
                  </motion.button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      <div className="card-wrap">
        <span className="card-frame" aria-hidden />
        <section className="card" aria-label="ใบสมัคร">
          <div className="wait-top">
            <p className="card-lead">
              ใบสมัครของคุณ
              <br />
              <span className="muted">ข้อมูลที่ HR เห็นตอนสัมภาษณ์</span>
            </p>
            {application && (
              <button type="button" className="pill-btn" onClick={startEdit}>
                <Pencil />
                แก้ไขข้อมูล
              </button>
            )}
          </div>

          {application ? (
            <>
              <div className="my-tabs" role="tablist" aria-label="หมวดของใบสมัคร">
                {TABS.map(([id, label]) => (
                  <button key={id} type="button" role="tab" aria-selected={tab === id} className={`my-tab ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>
                    {label}
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={tab}
                  role="tabpanel"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  {tab === 'resume' ? (
                    <div className="my-file">
                      <span className="my-file-ic">
                        <Pdf />
                      </span>
                      {application.resume ? (
                        <>
                          <span className="my-file-name">
                            <b>{application.resume.name}</b>
                            <span className="muted">{kb(application.resume.size)}</span>
                          </span>
                          <button type="button" className="pill-btn" onClick={() => void getResume()}>
                            ดาวน์โหลด
                          </button>
                        </>
                      ) : (
                        <span className="my-file-name">
                          <b>ไม่ได้แนบไฟล์</b>
                          <span className="muted">ระบบสร้างใบสมัครเป็น PDF ให้จากข้อมูลที่กรอก</span>
                        </span>
                      )}
                    </div>
                  ) : (
                    <dl className="my-grid">
                      {groups[GROUP_INDEX[tab]].rows.map(([k, v]) => (
                        <div key={k} className={v.length > 40 ? 'wide' : undefined}>
                          <dt>{k}</dt>
                          <dd>{v}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </motion.div>
              </AnimatePresence>
            </>
          ) : (
            <p className="muted">ยังไม่มีข้อมูลใบสมัคร</p>
          )}
        </section>
      </div>
    </motion.div>
  )

  // the view and the form swap with a fade, and the page below follows the new height instead of jumping
  return (
    <div className="mypage-slot">
      <AutoHeight>
        <AnimatePresence mode="wait" initial={false}>
          {editor ?? view}
        </AnimatePresence>
      </AutoHeight>
    </div>
  )
}
