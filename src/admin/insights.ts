// What matters right now, worked out from the same store the pages use. Pure: no storage, no React.
// Ordered by importance. No page shows the list at the moment; the pages use the types here.

import { dateKey, formatShort, interviewDateTime, startOfDay } from '../data'
import { eventLabel, fromIso, sizeOf } from '../events'
import type { PlaceFilter } from '../regions'
import { firstName, parseKey, type InterviewStatus, type Result, type Role, type useStore } from '../store'

export type AdminPage = 'dashboard' | 'queue' | 'candidates' | 'announce' | 'events' | 'links' | 'users' | 'howto'

/** filters a page opens with when another page sends the person there (the dashboard's drill-down) */
export type Preset = { status?: InterviewStatus; result?: Result; q?: string }

/** what to point at once the page is open: the rows (people / events) the note is about, and a line saying so */
export type Spot = {
  text: string
  /** candidates (lower-case emails) to highlight on the queue / show alone on the candidates page */
  emails?: string[]
  /** events to highlight on the events page */
  eventIds?: string[]
  /** the queue opens filtered to this status */
  status?: InterviewStatus
}

/** where to go: the page, plus the day / event / region and BU / filters it should open on */
export type GoOpts = { day?: Date; event?: string; place?: PlaceFilter; preset?: Preset; spot?: Spot }
export type Tone = 'now' | 'warn' | 'info' | 'ok'

export type Insight = {
  id: string
  /** higher = more important */
  weight: number
  tone: Tone
  /** a word for the tone, so colour is never the only cue */
  label: string
  title: string
  detail?: string
  /** where "go" takes the person; null for the all-clear note */
  page: AdminPage | null
  cta: string
  /** the queue and links pages follow this day */
  day?: Date
  /** what to highlight on the page "go" opens, so it is easy to find */
  spot?: Spot
}

const emailsOf = (list: { email: string }[]) => list.map((b) => b.email.toLowerCase())

type Store = ReturnType<typeof useStore>

const LABEL: Record<Tone, string> = { now: 'ตอนนี้', warn: 'ควรทำ', info: 'ข้อมูล', ok: 'เรียบร้อย' }

/** weight at or above this counts as something to do  */
export const ATTENTION = 55
/** weight at or above this is urgent */
export const URGENT = 80

const mins = (m: number) => {
  const r = Math.max(1, Math.round(m))
  return r < 60 ? `${r} นาที` : `${Math.floor(r / 60)} ชม.${r % 60 ? ` ${r % 60} นาที` : ''}`
}

export function buildInsights(store: Store, role: Role, nowMs: number): Insight[] {
  const admin = role === 'admin'
  const day = startOfDay(new Date(nowMs))
  const todayKey = dateKey(day)
  const out: Insight[] = []

  const person = (email: string) => store.accounts.find((a) => a.email.toLowerCase() === email.toLowerCase())
  const who = (email: string) => {
    const a = person(email)
    return a ? `คุณ${firstName(a.name)}` : email
  }
  const code = (queue: number) => `A${String(queue).padStart(2, '0')}`
  const eventName = (id: string) => store.events.find((e) => e.id === id)?.name
  const add = (i: Omit<Insight, 'label'>) => out.push({ ...i, label: LABEL[i.tone] })

  // ---- today's interviews ----
  const todays = store.bookings.filter((b) => b.date === todayKey).sort((a, b) => a.time.localeCompare(b.time))
  const start = (b: (typeof todays)[number]) => interviewDateTime(day, b.time).getTime()
  const end = (b: (typeof todays)[number]) => interviewDateTime(day, b.end).getTime()

  const live = todays.filter((b) => b.status === 'waiting' && start(b) <= nowMs && nowMs < end(b))
  if (live.length > 0) {
    const b = live[0]
    add({
      id: 'live',
      weight: 100,
      tone: 'now',
      title: live.length === 1 ? `กำลังสัมภาษณ์ ${who(b.email)} (${code(b.queue)})` : `กำลังสัมภาษณ์อยู่ ${live.length} คน`,
      detail: `${b.time}–${b.end} น. · ${eventName(b.eventId) ?? ''}`.replace(/ · $/, ''),
      page: 'queue',
      cta: 'ไปที่ตารางสัมภาษณ์',
      day,
      spot: { text: 'คิวที่กำลังสัมภาษณ์อยู่ตอนนี้', emails: emailsOf(live) },
    })
  }

  const overdue = todays.filter((b) => b.status === 'waiting' && end(b) <= nowMs)
  if (overdue.length > 0) {
    add({
      id: 'overdue',
      weight: 90,
      tone: 'warn',
      title: `มี ${overdue.length} คิวที่เลยเวลาแล้ว แต่ยังไม่ได้บันทึกสถานะ`,
      detail: overdue
        .slice(0, 3)
        .map((b) => `${code(b.queue)} ${who(b.email)}`)
        .join(' · '),
      page: 'queue',
      cta: 'ไปบันทึกสถานะ',
      day,
      spot: {
        text: `คิวที่เลยเวลาแล้วแต่ยังไม่ได้บันทึกสถานะ ${overdue.length} คิว · เปลี่ยนสถานะได้ที่ช่องด้านขวาของแถว`,
        emails: emailsOf(overdue),
        status: 'waiting',
      },
    })
  }

  const next = todays.find((b) => b.status === 'waiting' && start(b) > nowMs)
  if (next) {
    const left = (start(next) - nowMs) / 60_000
    add({
      id: 'next',
      weight: left <= 60 ? 70 : 50,
      tone: 'info',
      title: `คิวถัดไป ${next.time} น. · ${who(next.email)} (${code(next.queue)})`,
      detail: `อีก ${mins(left)}${eventName(next.eventId) ? ` · ${eventName(next.eventId)}` : ''}`,
      page: 'queue',
      cta: 'ดูคิววันนี้',
      day,
      spot: { text: 'คิวถัดไปของวันนี้', emails: emailsOf([next]) },
    })
  }

  const noshow = todays.filter((b) => b.status === 'noshow')
  if (noshow.length > 0) {
    add({
      id: 'noshow',
      weight: 30,
      tone: 'info',
      title: `วันนี้มีผู้สมัครไม่เข้าร่วม ${noshow.length} คน`,
      detail: noshow.map((b) => who(b.email)).join(' · '),
      page: 'queue',
      cta: 'ดูคิววันนี้',
      day,
      spot: { text: `ผู้สมัครที่ไม่เข้าร่วมวันนี้ ${noshow.length} คน`, emails: emailsOf(noshow), status: 'noshow' },
    })
  }

  // nothing today: point at the next busy day
  if (todays.length === 0) {
    const later = store.bookings
      .map((b) => parseKey(b.date))
      .filter((d) => d.getTime() > day.getTime())
      .sort((a, b) => a.getTime() - b.getTime())[0]
    if (later) {
      const n = store.bookings.filter((b) => b.date === dateKey(later)).length
      add({
        id: 'nextday',
        weight: 35,
        tone: 'info',
        title: `วันนี้ไม่มีสัมภาษณ์ วันถัดไปคือ ${formatShort(later)}`,
        detail: `มี ${n} คิว`,
        page: 'queue',
        cta: 'ไปดูวันนั้น',
        day: later,
      })
    }
  }

  // ---- decisions and candidates ----
  const decided = store.bookings.filter((b) => b.status === 'done' && (person(b.email)?.result ?? 'pending') === 'pending')
  if (decided.length > 0) {
    add({
      id: 'decide',
      weight: 60,
      tone: 'warn',
      title: `สัมภาษณ์แล้ว ${decided.length} คน ยังไม่ได้บันทึกผลพิจารณา`,
      detail: decided
        .slice(0, 3)
        .map((b) => who(b.email))
        .join(' · '),
      page: 'candidates',
      cta: 'ไปบันทึกผล',
      spot: {
        text: `สัมภาษณ์แล้วแต่ยังไม่ได้บันทึกผล ${decided.length} คน · กดที่ชื่อเพื่อบันทึกผลพิจารณา`,
        emails: emailsOf(decided),
      },
    })
  }

  const booked = new Set(store.bookings.map((b) => b.email.toLowerCase()))
  const unbooked = store.accounts.filter((a) => !booked.has(a.email.toLowerCase()))
  if (unbooked.length > 0) {
    add({
      id: 'unbooked',
      weight: 45,
      tone: 'info',
      title: `มี ${unbooked.length} คนสมัครแล้วแต่ยังไม่จองคิว`,
      page: 'candidates',
      cta: 'ดูรายชื่อ',
      spot: { text: `คนที่สมัครแล้วแต่ยังไม่จองคิว ${unbooked.length} คน`, emails: emailsOf(unbooked) },
    })
  }

  // ---- events (admins only) ----
  if (admin) {
    const open = store.events.filter((e) => e.active && fromIso(e.bookFrom) <= day && day <= fromIso(e.bookUntil))
    if (open.length === 0) {
      add({
        id: 'no-open-event',
        weight: 85,
        tone: 'warn',
        title: 'ตอนนี้ไม่มีอีเวนต์ที่เปิดรับจอง',
        detail: 'ผู้สมัครจะจองคิวไม่ได้จนกว่าจะเปิดอีเวนต์',
        page: 'events',
        cta: 'ไปที่อีเวนต์',
      })
    }
    for (const e of open) {
      const seats = sizeOf(e).seats
      const taken = store.bookings.filter((b) => b.eventId === e.id).length
      const left = Math.round((fromIso(e.bookUntil).getTime() - day.getTime()) / 864e5)
      if (left <= 3 && taken < seats) {
        add({
          id: `closing-${e.id}`,
          weight: 55,
          tone: 'warn',
          title: `อีเวนต์ ${eventLabel(e)} ปิดรับจอง${left <= 0 ? 'วันนี้' : `ใน ${left} วัน`}`,
          detail: `จองแล้ว ${taken} จาก ${seats} ที่นั่ง`,
          page: 'events',
          cta: 'ดูอีเวนต์',
          spot: { text: `อีเวนต์ที่ใกล้ปิดรับจอง: ${eventLabel(e)}`, eventIds: [e.id] },
        })
      } else if (seats > 0 && taken / seats >= 0.9) {
        add({
          id: `full-${e.id}`,
          weight: 55,
          tone: 'warn',
          title: `อีเวนต์ ${eventLabel(e)} ที่นั่งเกือบเต็ม`,
          detail: `จองแล้ว ${taken} จาก ${seats} ที่นั่ง`,
          page: 'events',
          cta: 'ดูอีเวนต์',
          spot: { text: `อีเวนต์ที่ที่นั่งเกือบเต็ม: ${eventLabel(e)}`, eventIds: [e.id] },
        })
      }
    }
  }

  if (out.length === 0) {
    add({ id: 'clear', weight: 0, tone: 'ok', title: 'ตอนนี้ไม่มีอะไรเร่งด่วนค่ะ', detail: 'ทุกอย่างเรียบร้อยดี', page: null, cta: '' })
  }

  return out.sort((a, b) => b.weight - a.weight)
}
