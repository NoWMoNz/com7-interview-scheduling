import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { contactEmail, realEmail } from './application'
import { Header } from './components/Header'
import { Headline } from './components/Headline'
import { Illustration, type Mood, type Stage } from './components/Illustration'
import { Timeline, type StepDef } from './components/Timeline'
import { PhaseBar } from './components/PhaseBar'
import { Toasts, type ToastItem } from './components/Toast'
import { MyApplication } from './components/MyApplication'
import { Faq } from './components/Faq'
import { HowTo } from './components/HowTo'
import { SLIDES } from './guide/slides'
import { LoginStep, type EntryMode } from './steps/LoginStep'
import { EventStep, type RosterView } from './steps/EventStep'
import { DateStep } from './steps/DateStep'
import { TimeStep } from './steps/TimeStep'
import { ConfirmStep } from './steps/ConfirmStep'
import { WaitingStep } from './steps/WaitingStep'
import { ResultStep } from './steps/ResultStep'
import { MONTHS_SHORT_TH, WEEKDAYS_TH, dateKey, formatShort, type Slot } from './data'
import {
  checkRoster,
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
  restoredCandidate,
  resultVisibleTo,
  saveApplication,
  saveBooking,
  signOut,
  useStore,
  type Result,
} from './store'

type User = { name: string; email: string }

/** a page opened from the header, shown in place of the booking steps */
type Panel = 'mine' | 'faq' | 'regions' | 'howto'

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

/** where someone who already has a booking lands: the booking's own event, day and slot, and the waiting room or the result */
function landingFor(email: string) {
  const booked = findBooking(email)
  const ev = booked && findEvent(booked.eventId)
  if (!booked || !ev) return null
  const slot: Slot = {
    time: booked.time,
    end: booked.end,
    queue: booked.queue,
    taken: false,
    left: 0,
    period: booked.time < '12:00' ? 'morning' : 'afternoon',
  }
  const resultOpen = resultVisibleTo(ev, booked, findAccount(email)?.result ?? 'pending')
  return { booked, eventId: ev.id, date: parseKey(booked.date), slot, note: booked.note, resultOpen, step: resultOpen ? RESULT : WAIT }
}

/** a reload keeps the session: if someone was signed in, start from where they would be after signing in */
function restore() {
  const user = restoredCandidate()
  if (!user) return null
  const land = landingFor(user.email)
  // until the application is finished (the consent is its last answer) they come in through the form again
  if (!land && !findApplication(user.email)?.pdpa) return null
  return { user, land }
}

export default function App() {
  const [boot] = useState(restore)
  const [pickedStep, setStep] = useState(boot ? (boot.land?.step ?? 1) : 0)
  const [user, setUser] = useState<User | null>(boot?.user ?? null)
  const [eventId, setEventId] = useState<string | null>(boot?.land?.eventId ?? null)
  const [date, setDate] = useState<Date | null>(boot?.land?.date ?? null)
  const [slot, setSlot] = useState<Slot | null>(boot?.land?.slot ?? null)
  const [note, setNote] = useState(boot?.land?.note ?? '')
  // the waiting room is asking "cancel this queue?"
  const [cancelAsking, setCancelAsking] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [oops, setOops] = useState(false)
  const [stage, setStage] = useState<Stage | null>(null) // the face for the part of the registration form being filled
  const [entry, setEntry] = useState<{ mode: EntryMode; name: string }>({ mode: 'login', name: '' })
  // a page opened from the header, shown in place of the booking steps ('regions' is the list a visitor browses before signing in)
  const [panel, setPanel] = useState<Panel | null>(null)
  // the slide the how-to guide is on (kept while the guide is closed, so it reopens where it was left)
  const [howto, setHowto] = useState(0)
  const { bookings, events, accounts, applications } = useStore()
  // what HR's applicant sheet allows this candidate (read again each time they come to pick a region)
  const [roster, setRoster] = useState<RosterView>({ status: 'checking' })
  const [, setTick] = useState(0) // forces a re-render as the clock moves (announcements, interview times)
  const event = events.find((e) => e.id === eventId) ?? null
  // HR may attach a different link at any time; this follows it live
  const booking = user ? bookings.find((b) => b.email.toLowerCase() === user.email.toLowerCase()) : undefined
  const filed = user ? findApplication(user.email) : undefined
  const mailTo = filed ? contactEmail(filed) : realEmail(user?.email ?? '')
  const applicationNote = filed ?(filed.resume ? `แนบเรซูเม่ ${filed.resume.name}` : 'ระบบสร้างเป็น PDF ให้จากข้อมูลที่กรอก') : undefined
  const meet = booking ? linkFor(booking) : ''
  const meetWaiting = noLinkLabel(booking)

  // results: the event this person booked, HR's decision, and whether it has been announced yet
  const bookedEvent = booking ? events.find((e) => e.id === booking.eventId) : undefined
  const account = user ? accounts.find((a) => a.email.toLowerCase() === user.email.toLowerCase()) : undefined
  const result: Result = account?.result || 'pending'
  // the file names every shop "ID9 : BN-Zeer-…": the candidate reads the name without the number
  const shop = account?.store?.name.replace(/^ID\d+\s*:\s*/i, '')
  const announced = isAnnounced(bookedEvent) // reads the clock; the timer below re-renders when a scheduled time arrives
  // if HR takes the results back while the result is open, the waiting room shows again
  // a result opens for someone once HR has decided, or once an undecided person has actually interviewed
  const resultOpen = !!booking && resultVisibleTo(bookedEvent, booking, result)
  const step = pickedStep === RESULT && !resultOpen ? WAIT : pickedStep
  const scheduledAt = bookedEvent?.announceAt && !announced ? bookedEvent.announceAt : undefined
  const hasBooking = !!booking
  const noShow = booking?.status === 'noshow'
  const interviewDone = !!booking && !noShow && interviewHeld(booking)
  // only counts while the waiting room is actually showing the question
  const askingCancel = cancelAsking && step === WAIT && !noShow && !interviewDone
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

  const closePanel = useCallback(() => setPanel(null), [])

  // header: the candidate's own page, the way back to the region list, sign out
  const openPanel = (p: Panel | null) => {
    setPanel(p)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const openMine = () => {
    if (user) return openPanel('mine')
    // a visitor is sent to the sign-in form, wherever they were browsing
    openPanel(null)
    toast('เข้าสู่ระบบก่อน แล้วดูใบสมัครของคุณได้ที่นี่')
  }
  const pickRegion = () => {
    if (!user) return openPanel('regions') // anyone can look at the regions; choosing one asks them to sign in
    // a live booking is changed from the waiting room; picking again is for someone with no queue, a missed one, or a "not this time"
    if (booking && booking.status !== 'noshow' && !(resultOpen && result === 'fail')) {
      return toast('คุณมีคิวสัมภาษณ์อยู่แล้ว ดูรายละเอียดได้ที่ "การสมัครของฉัน"')
    }
    setPanel(null)
    setStep(1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const logout = async () => {
    await signOut()
    setUser(null)
    setEventId(null)
    setDate(null)
    setSlot(null)
    setNote('')
    setStage(null)
    setPanel(null)
    setStep(0)
    toast('ออกจากระบบแล้ว')
  }

  // on a slow network the page paints before the first load is in (main.tsx waits 2.5s at most), so the kept session
  // could not be picked up at the first paint: pick it up once the data arrives
  useEffect(() => {
    if (user) return
    const late = restore()
    if (!late) return
    setUser(late.user)
    if (late.land) {
      setEventId(late.land.eventId)
      setDate(late.land.date)
      setSlot(late.land.slot)
      setNote(late.land.note)
    }
    setStep(late.land?.step ?? 1)
  }, [user, accounts, bookings, applications])

  // the applicant sheet changes all the time: read it whenever the candidate comes to pick a region
  const rosterFor = useRef<string | null>(null)
  const loadRoster = useCallback((email: string) => {
    // the same person keeps what they were shown while it is read again; someone else starts from "checking"
    const same = rosterFor.current === email
    rosterFor.current = email
    setRoster((r) => (same && r.status === 'ok' ? r : { status: 'checking' }))
    void checkRoster().then((r) => {
      if (rosterFor.current === email) setRoster(r)
    })
  }, [])
  useEffect(() => {
    if (user && step === 1) loadRoster(user.email)
  }, [user, step, loadRoster])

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
        title: 'เข้าสู่ระบบ',
        summary: user ? `คุณ${user.name}` : undefined,
        content: (
          <LoginStep
            onHowTo={() => {
              setPanel('howto')
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            onModeChange={(mode, name) => setEntry({ mode, name })}
            onMood={setStage}
            onFail={() => {
              setOops(true)
              window.setTimeout(() => setOops(false), 2400)
            }}
            onSuccess={(u) => {
              setUser(u)
              setStage(null)
              // already booked? go straight back to the waiting room
              const land = landingFor(u.email)
              if (land) {
                setEventId(land.eventId)
                setDate(land.date)
                setSlot(land.slot)
                setNote(land.note)
                setStep(land.step)
                if (land.resultOpen) toast('ยินดีต้อนรับกลับ ผลสัมภาษณ์ของคุณประกาศแล้ว')
                // only an interview still ahead is "a queue you already have"
                else toast(land.booked.status === 'noshow' || interviewHeld(land.booked) ? 'ยินดีต้อนรับกลับ' : 'ยินดีต้อนรับกลับ คุณมีคิวสัมภาษณ์อยู่แล้ว')
                return
              }
              setStep(1)
              toast('เข้าสู่ระบบสำเร็จ')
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
            roster={roster}
            onRetryRoster={() => user && loadRoster(user.email)}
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
              if (problem === 'day') {
                // the page was open past midnight, or HR changed the schedule: this day or time is not offered any more
                toast('วันหรือเวลานี้จองไม่ได้แล้ว เลือกวันใหม่อีกครั้ง')
                setDate(null)
                setSlot(null)
                setStep(2)
                return false
              }
              if (problem === 'locked') {
                toast('เปลี่ยนคิวไม่ได้ ใกล้เวลาสัมภาษณ์เกินไป')
                setStep(WAIT)
                return false
              }
              if (problem === 'region' || problem === 'rejected') {
                // the applicant sheet changed since the region was picked: back to the regions, which say why
                toast(
                  problem === 'region'
                    ? 'เลือกได้เฉพาะภาคที่ระบุในรายชื่อผู้สมัคร เลือกภาคใหม่อีกครั้ง'
                    : 'จองคิวไม่ได้ ตามรายชื่อผู้สมัครของ HR',
                )
                setDate(null)
                setSlot(null)
                setStep(1)
                return false
              }
              if (problem) {
                toast(
                  problem === 'closed'
                    ? 'ภาคนี้ปิดรับจองแล้ว'
                    : problem === 'unchecked'
                      ? 'ตรวจสอบรายชื่อผู้สมัครไม่ได้ชั่วคราว ลองอีกครั้งในอีกสักครู่'
                      : 'จองไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง',
                )
                return false
              }
              // the application was filled at registration; the booking adds which position it is for
              const filled = findApplication(user.email)
              if (filled) {
                void saveApplication(user.email, {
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
            asking={cancelAsking}
            onAsking={setCancelAsking}
            toast={toast}
            onRebook={() => {
              setDate(null)
              setSlot(null)
              setStep(2)
            }}
            onCancel={async () => {
              if (!user) return
              if (!(await removeBooking(user.email))) {
                toast('ยกเลิกไม่ได้ ใกล้เวลาสัมภาษณ์เกินไป')
                return
              }
              // no separate "move" button: cancelling frees the seat and starts booking again from the region list
              setEventId(null)
              setDate(null)
              setSlot(null)
              setNote('')
              setStep(1)
              toast('ยกเลิกคิวแล้ว เลือกภาค วัน และคิวใหม่ได้เลย')
            }}
          />
        ),
      },
      {
        id: 'result',
        title: 'ประกาศผล',
        content: bookedEvent && user && resultOpen && (
          <ResultStep email={mailTo} shop={shop} event={bookedEvent} result={result} hasOthers={othersOpen} onOther={() => setStep(1)} />
        ),
      },
    ],
    [user, mailTo, event, eventId, events, date, slot, note, applicationNote, toast, meet, meetWaiting, bookedEvent, resultOpen, result, shop, othersOpen, scheduledAt, booking?.status, roster, loadRoster, cancelAsking],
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

  // the waiting room after the interview, or after a missed one, or while it asks before cancelling
  const waitHeadline = askingCancel && date
    ? {
        key: 'wait-cancel',
        lines: ['แน่ใจนะว่าจะยกเลิกคิว'],
        tail: '',
        hl: `วัน${WEEKDAYS_TH[date.getDay()]}ที่ ${date.getDate()} ${MONTHS_SHORT_TH[date.getMonth()]}`,
      }
    : noShow
    ? { key: 'wait-noshow', lines: ['พลาดคิวสัมภาษณ์ไปไม่เป็นไร'], tail: 'จองคิว ', hl: 'ใหม่ได้เลย' }
    : interviewDone
      ? { key: 'wait-done', lines: ['สัมภาษณ์เสร็จแล้ว ขอบคุณคุณ' + who], tail: 'ตอนนี้ ', hl: 'รอประกาศผล' }
      : null

  // a page opened from the header takes the place of the booking steps
  const view = (panel === 'mine' && !user) || (panel === 'regions' && user) ? null : panel

  // headline copy follows the candidate's progress
  const stepHeadline =
    step === RESULT
      ? resultHeadline
      : step === WAIT && waitHeadline
        ? waitHeadline
        : step === 0
      ? entry.mode === 'passed'
        ? { key: 'screen-pass', lines: [`ยินดีด้วยคุณ${entry.name}`], tail: 'คุณผ่าน', hl: 'รอบที่ 1 แล้ว' }
        : entry.mode === 'profile'
        ? { key: 'apply', lines: ['ตรวจใบสมัครให้ครบ'], tail: 'แล้วไป', hl: 'เลือกวันสัมภาษณ์' }
        : entry.mode === 'waiting'
          ? { key: 'screen-wait', lines: [`ผลสัมภาษณ์ของคุณ${entry.name}`], tail: 'รอบที่ 1 ', hl: 'รอพิจารณา' }
          : entry.mode === 'failed'
            ? { key: 'screen-fail', lines: [`ขอบคุณคุณ${entry.name} ที่มาสัมภาษณ์`], tail: 'รอบที่ 1 ', hl: 'ยังไม่ผ่าน' }
            : entry.mode === 'contact'
              ? { key: 'screen-contact', lines: [`คุณ${entry.name}`], tail: 'กรุณา', hl: 'ติดต่อ HR' }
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

  const headline =
    view === 'mine'
      ? { key: 'view-mine', lines: ['ใบสมัครและคิวสัมภาษณ์ของ'], tail: '', hl: `คุณ${who}` }
      : view === 'faq'
        ? { key: 'view-faq', lines: ['ข้อสงสัยก่อนวันสัมภาษณ์'], tail: '', hl: 'ตอบไว้ให้แล้ว' }
        : view === 'howto'
          ? { key: `view-howto-${howto}`, ...SLIDES[howto].head }
        : view === 'regions'
          ? { key: 'view-regions', lines: ['สนใจฝึกงานกับเรา'], tail: 'ใน', hl: 'ภาคไหนดี' }
          : stepHeadline

  // the character's mood follows the step (and flinches when login fails)
  const resultMood: Mood = result === 'pass' ? 'cheer' : result === 'fail' ? 'comfort' : 'hope'
  const interviewToday = !!date && date.toDateString() === new Date().toDateString()
  const stepMood: Mood =
    step === RESULT
      ? resultMood
      : askingCancel
        ? 'worry'
        : step === WAIT && noShow
        ? 'oops'
        : step === WAIT && interviewDone
          ? 'relax'
          : step === WAIT && interviewToday
          ? 'today'
          : step === 0
      ? oops
        ? 'oops'
        : entry.mode === 'profile'
          ? (stage?.mood ?? 'welcome')
          : ({ login: 'wave', passed: 'cheer', waiting: 'hope', failed: 'comfort', contact: 'curious' } as const)[entry.mode]
      : (['wave', 'browse', 'think', 'focus', 'excited', 'happy'] as const)[step]

  // each header page has its own reaction. "My application" follows where the candidate stands (the same faces as the waiting room
  // and the result), and while the form is open each part of it has its own face
  const mineMood: Mood = stage?.mood ?? (resultOpen ? (result === 'fail' ? 'thanks' : 'present') : interviewDone ? 'relax' : 'present')
  const mineSay = resultOpen
    ? result === 'pass'
      ? 'ผ่านแล้ว ยินดีด้วย!'
      : result === 'fail'
        ? 'ขอบคุณที่มานะ'
        : 'กำลังพิจารณาอยู่'
    : noShow
      ? 'จองคิวใหม่ได้นะ'
      : interviewDone
        ? 'รอประกาศผลนะ'
        : booking
          ? 'คิวของคุณ'
          : 'ใบสมัครพร้อมแล้ว!'
  const viewMood: Mood | null =
    view === 'mine' ? mineMood : view === 'regions' ? 'pick' : view === 'faq' ? 'curious' : view === 'howto' ? SLIDES[howto].mood : null
  const mood: Mood = viewMood ?? stepMood
  const say = view
    ? view === 'mine'
      ? stage
        ? 'แก้ได้เลยนะ' // the form's own lines are about filling it in; here she just cheers the edit on
        : mineSay
      : view === 'regions'
        ? 'ดูได้เลยนะ!'
        : view === 'howto'
          ? SLIDES[howto].say
          : undefined
    : step === 0 && entry.mode === 'profile'
      ? stage?.say
      : askingCancel
        ? 'จะไปแล้วเหรอ…'
        : undefined

  return (
    <div className="app">
      <Header user={user} mail={mailTo} active={view ?? (user && step === 1 ? 'regions' : null)} onMyApplication={openMine} onPickRegion={pickRegion} onFaq={() => openPanel('faq')} onHowTo={() => openPanel('howto')} onLogout={() => void logout()} />

      <main className={`hero ${!view && step === 0 && entry.mode === 'profile' && stage ? 'filling' : ''}`}>
        <section className="hero-main">
          <Headline phaseKey={headline.key} lines={headline.lines} tail={headline.tail} highlight={headline.hl} />

          {section > 0 && !view && <PhaseBar current={section - 1} />}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={view ?? section}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.18 } }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
              {view === 'mine' && user ? (
                <MyApplication
                  email={user.email}
                  booking={booking}
                  event={bookedEvent}
                  result={resultOpen ? result : undefined}
                  application={filed}
                  meet={meet}
                  meetWaiting={meetWaiting}
                  toast={toast}
                  onChoose={pickRegion}
                  onBack={closePanel}
                  onMood={setStage}
                />
              ) : view === 'faq' ? (
                <Faq onBack={closePanel} />
              ) : view === 'howto' ? (
                <HowTo
                  index={howto}
                  onIndex={setHowto}
                  onBack={closePanel}
                  onDone={() => {
                    closePanel()
                    setHowto(0)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  doneLabel={!user ? 'เข้าสู่ระบบเลย' : booking ? 'กลับไปดูคิวของฉัน' : 'ไปจองคิวเลย'}
                />
              ) : view === 'regions' ? (
                <div className="mypage">
                  <button type="button" className="back-link" onClick={closePanel}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="m15 5-7 7 7 7" />
                    </svg>
                    กลับไปหน้าเข้าสู่ระบบ
                  </button>
                  <div className="card-wrap">
                    <span className="card-frame" aria-hidden />
                    <div className="card">
                      <EventStep
                        events={events.filter((e) => e.active)}
                        value={null}
                        onPick={(ev) => {
                          setPanel(null)
                          setStep(0)
                          window.scrollTo({ top: 0, behavior: 'smooth' })
                          toast(`เข้าสู่ระบบก่อน แล้วจองคิว${ev.name}ได้เลย`)
                        }}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <Timeline
                  steps={steps.slice(from, to + 1)}
                  current={step - from}
                  delay={moved ? 0.05 : 0.85}
                  onJump={(i) => setStep(from + i)}
                  onLockedClick={() => toast('ทำขั้นตอนก่อนหน้าให้เสร็จก่อน แล้วขั้นตอนนี้จะเปิดให้')}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </section>

        <aside className="hero-side">
          <Illustration
            mood={mood}
            say={say}
            pickLabel={!view && step >= 2 && date ? formatShort(date) : undefined}
            pickSub={!view && step >= 2 && slot ? `${slot.time}–${slot.end} น.` : undefined}
          />
        </aside>
      </main>

      <Toasts items={toasts} />
    </div>
  )
}
