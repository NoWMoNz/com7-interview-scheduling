import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Header } from './components/Header'
import { Headline } from './components/Headline'
import { Illustration, type Mood, type Stage } from './components/Illustration'
import { Timeline, type StepDef } from './components/Timeline'
import { PhaseBar } from './components/PhaseBar'
import { Toasts, type ToastItem } from './components/Toast'
import { LoginStep } from './steps/LoginStep'
import { EventStep } from './steps/EventStep'
import { DateStep } from './steps/DateStep'
import { TimeStep } from './steps/TimeStep'
import { ConfirmStep } from './steps/ConfirmStep'
import { WaitingStep } from './steps/WaitingStep'
import { ResultStep } from './steps/ResultStep'
import { MONTHS_SHORT_TH, WEEKDAYS_TH, dateKey, formatShort, type Slot } from './data'
import {
  eventAvailability,
  findAccount,
  findApplication,
  findBooking,
  findEvent,
  interviewHeld,
  isAnnounced,
  linkFor,
  noLinkLabel,
  onStoreError,
  parseKey,
  refresh,
  removeBooking,
  resultVisibleTo,
  saveApplication,
  saveBooking,
  useStore,
  type Result,
} from './store'

type User = { name: string; email: string }

let toastId = 0

// steps: 0 login · 1 event · 2 day · 3 time · 4 confirm · 5 waiting room · 6 result
const WAIT = 5
const RESULT = 6
// the candidate only sees one section at a time: [first step, last step]
const SECTIONS: [number, number][] = [
  [0, 0], // login
  [1, 4], // booking: event · day · time · confirm
  [WAIT, WAIT],
  [RESULT, RESULT],
]
const sectionOf = (step: number) => SECTIONS.findIndex(([a, b]) => step >= a && step <= b)

export default function App() {
  const [pickedStep, setStep] = useState(0)
  const [user, setUser] = useState<User | null>(null)
  const [eventId, setEventId] = useState<string | null>(null)
  const [date, setDate] = useState<Date | null>(null)
  const [slot, setSlot] = useState<Slot | null>(null)
  const [note, setNote] = useState('')
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [oops, setOops] = useState(false)
  const [stage, setStage] = useState<Stage | null>(null) // the face for the part of the registration form being filled
  const [registering, setRegistering] = useState(false)
  const { bookings, events, accounts } = useStore()
  const [, setTick] = useState(0) // forces a re-render as the clock moves (announcements, interview times)
  const event = events.find((e) => e.id === eventId) ?? null
  // HR may attach a different link at any time; this follows it live
  const booking = user ? bookings.find((b) => b.email.toLowerCase() === user.email.toLowerCase()) : undefined
  const filed = user ? findApplication(user.email) : undefined
  const applicationNote = filed ? (filed.resume ? `แนบเรซูเม่ ${filed.resume.name}` : 'ระบบสร้างเป็น PDF ให้จากข้อมูลที่กรอก') : undefined
  const meet = booking ? linkFor(booking) : ''
  const meetWaiting = noLinkLabel(booking)

  // results: the event this person booked, HR's decision, and whether it has been announced yet
  const bookedEvent = booking ? events.find((e) => e.id === booking.eventId) : undefined
  const result: Result = (user && accounts.find((a) => a.email.toLowerCase() === user.email.toLowerCase())?.result) || 'pending'
  const announced = isAnnounced(bookedEvent) // reads the clock; the timer below re-renders when a scheduled time arrives
  // if HR takes the results back while the result is open, the waiting room shows again
  // a result opens for someone once HR has decided, or once an undecided person has actually interviewed
  const resultOpen = !!booking && resultVisibleTo(bookedEvent, booking, result)
  const step = pickedStep === RESULT && !resultOpen ? WAIT : pickedStep
  const scheduledAt = bookedEvent?.announceAt && !announced ? bookedEvent.announceAt : undefined
  const hasBooking = !!booking
  const noShow = booking?.status === 'noshow'
  const interviewDone = !!booking && !noShow && interviewHeld(booking)
  // after a "fail", offer the other events that still have room
  const othersOpen =
    resultOpen && result === 'fail' && user
      ? events.some((e) => e.active && e.id !== bookedEvent?.id && eventAvailability(e, user.email).state === 'open')
      : false

  const toast = useCallback((text: string) => {
    const id = ++toastId
    setToasts((t) => [...t.slice(-2), { id, text }])
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600)
  }, [])

  // a save that failed on the server shows up here
  useEffect(() => onStoreError(toast), [toast])

  // when a scheduled announcement time arrives, ask the server again: the result only becomes readable then
  useEffect(() => {
    if (!scheduledAt) return
    const id = window.setTimeout(() => void refresh(['reviews']), Math.max(0, scheduledAt - Date.now()) + 1500)
    return () => window.clearTimeout(id)
  }, [scheduledAt])

  // time moves on while the page is open: a scheduled announcement arrives, an interview time passes
  useEffect(() => {
    if (!hasBooking) return
    const id = window.setInterval(() => setTick((n) => n + 1), 5000)
    return () => window.clearInterval(id)
  }, [hasBooking])

  // results open on their own the moment HR announces
  const wasAnnounced = useRef(false)
  useEffect(() => {
    if (resultOpen && !wasAnnounced.current && step === WAIT) {
      setStep(RESULT)
      toast('HR ประกาศผลสัมภาษณ์แล้ว')
    }
    wasAnnounced.current = resultOpen
  }, [resultOpen, step, toast])

  // the result sits at the bottom of the timeline: bring it into view once the card has opened
  useEffect(() => {
    if (step !== RESULT) return
    const id = window.setTimeout(() => {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      document.querySelector('.resultstep')?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
    }, 900)
    return () => window.clearTimeout(id)
  }, [step])

  const steps: StepDef[] = useMemo(
    () => [
      {
        id: 'login',
        title: 'เข้าสู่ระบบ / สมัครสมาชิก',
        summary: user ? `คุณ${user.name}` : undefined,
        content: (
          <LoginStep
            onModeChange={(m) => setRegistering(m === 'register')}
            onMood={setStage}
            onFail={() => {
              setOops(true)
              window.setTimeout(() => setOops(false), 2400)
            }}
            onSuccess={(u, kind) => {
              setUser(u)
              setRegistering(false)
              // already booked? go straight back to the waiting room
              const booked = kind === 'login' ? findBooking(u.email) : undefined
              const bookedEvent = booked && findEvent(booked.eventId)
              if (booked && bookedEvent) {
                setEventId(bookedEvent.id)
                setDate(parseKey(booked.date))
                setSlot({
                  time: booked.time,
                  end: booked.end,
                  queue: booked.queue,
                  taken: false,
                  left: 0,
                  period: booked.time < '12:00' ? 'morning' : 'afternoon',
                })
                setNote(booked.note)
                if (resultVisibleTo(bookedEvent, booked, findAccount(u.email)?.result ?? 'pending')) {
                  setStep(RESULT)
                  toast('ยินดีต้อนรับกลับ ผลสัมภาษณ์ของคุณประกาศแล้ว')
                } else {
                  setStep(WAIT)
                  // only an interview still ahead is "a queue you already have"
                  toast(booked.status === 'noshow' || interviewHeld(booked) ? 'ยินดีต้อนรับกลับ' : 'ยินดีต้อนรับกลับ คุณมีคิวสัมภาษณ์อยู่แล้ว')
                }
                return
              }
              setStep(1)
              toast(kind === 'register' ? 'สมัครสมาชิกสำเร็จ ยินดีต้อนรับ' : 'เข้าสู่ระบบสำเร็จ')
            }}
          />
        ),
      },
      {
        id: 'event',
        title: 'เลือกภาค',
        summary: event ? event.name : undefined,
        content: (
          <EventStep
            events={events.filter((e) => e.active)}
            email={user?.email}
            value={eventId}
            onPick={(ev) => {
              if (ev.id !== eventId) {
                setDate(null)
                setSlot(null)
              }
              setEventId(ev.id)
              setStep(2)
            }}
          />
        ),
      },
      {
        id: 'date',
        title: 'เลือกวันสัมภาษณ์',
        summary: date ? formatShort(date) : undefined,
        content: event && (
          <DateStep
            key={event.id}
            event={event}
            email={user?.email}
            value={date}
            onChange={(d) => {
              setDate(d)
              setSlot(null)
            }}
            onNext={() => setStep(3)}
          />
        ),
      },
      {
        id: 'time',
        title: 'เลือกคิว',
        summary: slot ? `${slot.time} น. · ออนไลน์` : undefined,
        content: event && date && (
          <TimeStep
            event={event}
            date={date}
            email={user?.email}
            slot={slot}
            onSlot={setSlot}
            onBack={() => setStep(2)}
            onNext={() => setStep(4)}
          />
        ),
      },
      {
        id: 'confirm',
        title: 'ยืนยันการจอง',
        summary: 'จองแล้ว',
        content: event && date && slot && (
          <ConfirmStep
            event={event}
            date={date}
            slot={slot}
            note={note}
            onNote={setNote}
            applicationNote={applicationNote}
            onBack={() => setStep(3)}
            onSubmit={async () => {
              if (!user) return false
              const problem = await saveBooking({
                email: user.email,
                eventId: event.id,
                date: dateKey(date),
                time: slot.time,
                end: slot.end,
                queue: slot.queue,
                note,
                status: 'waiting',
                bookedAt: Date.now(),
              })
              if (problem === 'full') {
                // someone took the last seat a moment earlier: pick another time
                toast('คิวนี้เพิ่งเต็ม เลือกเวลาอื่นได้เลย')
                setSlot(null)
                setStep(3)
                return false
              }
              if (problem === 'locked') {
                toast('เลื่อนนัดไม่ได้ ใกล้เวลาสัมภาษณ์เกินไป ติดต่อ hr@comm7.co')
                setStep(WAIT)
                return false
              }
              if (problem) {
                toast(problem === 'closed' ? 'ภาคนี้ปิดรับจองแล้ว' : 'จองไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง')
                return false
              }
              // the application was filled at registration; the booking adds which position it is for
              const filled = findApplication(user.email)
              if (filled) {
                saveApplication(user.email, {
                  ...filled,
                  positionType: event.name,
                  positionApplied: '',
                  submittedAt: Date.now(),
                })
              }
              return true
            }}
            onDone={() => {
              setStep(WAIT)
              toast('จองคิวสัมภาษณ์เรียบร้อย')
            }}
          />
        ),
      },
      {
        id: 'wait',
        title: 'รอสัมภาษณ์',
        content: event && date && slot && (
          <WaitingStep
            event={event}
            date={date}
            slot={slot}
            meet={meet}
            meetWaiting={meetWaiting}
            status={booking?.status ?? 'waiting'}
            announceAt={scheduledAt}
            onOtherEvent={() => setStep(1)}
            toast={toast}
            onReschedule={() => {
              setSlot(null)
              setStep(2)
            }}
            onCancel={async () => {
              if (!user) return
              if (!(await removeBooking(user.email))) {
                toast('ยกเลิกไม่ได้ ใกล้เวลาสัมภาษณ์เกินไป ติดต่อ hr@comm7.co')
                return
              }
              setEventId(null)
              setDate(null)
              setSlot(null)
              setNote('')
              setStep(1)
              toast('ยกเลิกคิวแล้ว เลือกอีเวนต์ใหม่ได้เลย')
            }}
          />
        ),
      },
      {
        id: 'result',
        title: 'ประกาศผล',
        content: bookedEvent && user && resultOpen && (
          <ResultStep email={user.email} event={bookedEvent} result={result} hasOthers={othersOpen} onOther={() => setStep(1)} />
        ),
      },
    ],
    [user, event, eventId, events, date, slot, note, applicationNote, toast, meet, meetWaiting, bookedEvent, resultOpen, result, othersOpen, scheduledAt, booking?.status],
  )

  const section = sectionOf(step)
  const [from, to] = SECTIONS[section]
  // the first section slides in with the page; later ones open quickly
  const [seenSection, setSeenSection] = useState(section)
  const [moved, setMoved] = useState(false)
  if (seenSection !== section) {
    setSeenSection(section)
    setMoved(true)
  }

  const who = user?.name ?? ''
  const resultHeadline =
    result === 'pass'
      ? { key: 'result-pass', lines: ['ขอแสดงความยินดี'], tail: `คุณ${who} `, hl: 'ผ่านการสัมภาษณ์' }
      : result === 'fail'
        ? { key: 'result-fail', lines: [`ขอบคุณคุณ${who} ที่มาสัมภาษณ์`], tail: 'ผลรอบนี้ ', hl: 'ยังไม่ผ่าน' }
        : { key: 'result-wait', lines: [`ผลสัมภาษณ์ของคุณ${who}`], tail: 'อยู่ในสถานะ ', hl: 'รอพิจารณา' }

  // the waiting room after the interview, or after a missed one
  const waitHeadline = noShow
    ? { key: 'wait-noshow', lines: ['พลาดคิวสัมภาษณ์ไปไม่เป็นไร'], tail: 'จองคิว ', hl: 'ใหม่ได้เลย' }
    : interviewDone
      ? { key: 'wait-done', lines: ['สัมภาษณ์เสร็จแล้ว ขอบคุณคุณ' + who], tail: 'ตอนนี้ ', hl: 'รอประกาศผล' }
      : null

  // headline copy follows the candidate's progress
  const headline =
    step === RESULT
      ? resultHeadline
      : step === WAIT && waitHeadline
        ? waitHeadline
        : step === 0
      ? registering
        ? stage
          ? { key: 'apply', lines: ['กรอกใบสมัครให้ครบ'], tail: 'แล้วไป', hl: 'เลือกวันสัมภาษณ์' }
          : { key: 'register', lines: ['สมัครสมาชิกเพื่อนัด'], tail: '', hl: 'สัมภาษณ์ฝึกงาน' }
        : { key: 'login', lines: ['เข้าสู่ระบบเพื่อนัด'], tail: '', hl: 'สัมภาษณ์ฝึกงาน' }
      : step === 1 || !event
        ? { key: 'pick', lines: [`สวัสดีคุณ${user?.name ?? ''} สนใจฝึกงานกับเรา`], tail: 'ใน', hl: 'ภาคไหนดี' }
        : step < WAIT || !date
          ? { key: `welcome-${event.id}`, lines: [`สวัสดีคุณ${user?.name ?? ''} สนใจฝึกงานกับเรา`], tail: 'ใน', hl: event.name }
          : {
              key: `done-${date.getTime()}`,
              lines: ['จองคิวเรียบร้อยแล้ว เจอกัน'],
              tail: '',
              hl: `วัน${WEEKDAYS_TH[date.getDay()]}ที่ ${date.getDate()} ${MONTHS_SHORT_TH[date.getMonth()]}`,
            }

  // the character's mood follows the step (and flinches when login fails)
  const resultMood: Mood = result === 'pass' ? 'cheer' : result === 'fail' ? 'comfort' : 'hope'
  const mood: Mood =
    step === RESULT
      ? resultMood
      : step === WAIT && noShow
        ? 'oops'
        : step === WAIT && interviewDone
          ? 'hope'
          : step === 0
      ? oops
        ? 'oops'
        : registering
          ? (stage?.mood ?? 'welcome')
          : 'wave'
      : (['wave', 'browse', 'think', 'focus', 'excited', 'happy'] as const)[step]

  return (
    <div className="app">
      <Header onContact={() => toast('ส่งข้อความถึงทีม HR ได้ที่ hr@comm7.co')} />

      <main className={`hero ${step === 0 && registering && stage ? 'filling' : ''}`}>
        <section className="hero-main">
          <Headline phaseKey={headline.key} lines={headline.lines} tail={headline.tail} highlight={headline.hl} />

          {section > 0 && <PhaseBar current={section - 1} />}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={section}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.18 } }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
              <Timeline
                steps={steps.slice(from, to + 1)}
                current={step - from}
                delay={moved ? 0.05 : 0.85}
                onJump={(i) => setStep(from + i)}
                onLockedClick={() => toast('ทำขั้นตอนก่อนหน้าให้เสร็จก่อน แล้วขั้นตอนนี้จะเปิดให้')}
              />
            </motion.div>
          </AnimatePresence>
        </section>

        <aside className="hero-side">
          <Illustration
            mood={mood}
            say={step === 0 && registering ? stage?.say : undefined}
            pickLabel={step >= 2 && date ? formatShort(date) : undefined}
            pickSub={step >= 2 && slot ? `${slot.time}–${slot.end} น.` : undefined}
          />
        </aside>
      </main>

      <Toasts items={toasts} />
    </div>
  )
}
