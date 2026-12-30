// ---------- Events: what HR creates, and the interview slots generated from it ----------
// Pure helpers only (no storage), so both the candidate flow and the admin area can use them.

import { addDays, dateKey, MONTHS_SHORT_TH, startOfDay, type Slot } from './data'
import { buLabel, type BuOrAny } from '../supabase/functions/_shared/bu'

export type EventDef = {
  id: string
  /** the region (ภาค) this round of interviews is for, e.g. ภาคเหนือ */
  name: string
  /** the BU the interviews are for ('' = not tied to one; the form always asks for one) */
  bu: BuOrAny
  /** candidates can book from / until these dates (ISO yyyy-mm-dd, inclusive) */
  bookFrom: string
  bookUntil: string
  /** interviews happen on weekdays between these dates (inclusive) */
  interviewFrom: string
  interviewTo: string
  dayStart: string // 'HH:MM'
  dayEnd: string
  lunch: boolean // skip 12:00–13:00
  minutes: number
  /** candidates that can share one slot */
  capacity: number
  /** off = hidden from candidates */
  active: boolean
  /** dateKey()s HR closed */
  closedDays: string[]
  /** when results become visible to the candidates of this event; unset = not announced */
  announceAt?: number
  createdAt: number
  /** who changed the event, when and why: newest last */
  edits?: EventEdit[]
}

export type EventEdit = { by: string; at: number; reason: string }

export type EventInput = Omit<EventDef, 'id' | 'createdAt' | 'edits'>

/** "ภาคเหนือ · iCare": one region can have an event per BU, so the region alone does not tell them apart */
export const eventLabel = (ev: Pick<EventDef, 'name' | 'bu'>) => (ev.bu ? `${ev.name} · ${buLabel(ev.bu)}` : ev.name)

/** where a candidate belongs: the event they booked, or before that the region and BU on HR's sheet; '' = not known */
export const placeLabel = (ev?: Pick<EventDef, 'name' | 'bu'>, sheet?: { region: string; bu: BuOrAny }) =>
  ev ? eventLabel(ev) : sheet ? [sheet.region, buLabel(sheet.bu)].filter(Boolean).join(' · ') : ''

export const MAX_RANGE_DAYS = 180

const LUNCH_START = 12 * 60
const LUNCH_END = 13 * 60

// ---------- dates ----------

const pad = (n: number) => String(n).padStart(2, '0')
export const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function fromIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

const validIso = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(fromIso(iso).getTime())
const isWeekday = (d: Date) => d.getDay() !== 0 && d.getDay() !== 6

/** every weekday between the interview dates (closed days included): what HR sees when closing days */
export function rangeDays(ev: Pick<EventDef, 'interviewFrom' | 'interviewTo'>): Date[] {
  if (!validIso(ev.interviewFrom) || !validIso(ev.interviewTo)) return []
  const out: Date[] = []
  const to = fromIso(ev.interviewTo)
  for (let d = fromIso(ev.interviewFrom), i = 0; d <= to && i <= MAX_RANGE_DAYS; d = addDays(d, 1), i++) {
    if (isWeekday(d)) out.push(d)
  }
  return out
}

/** the days interviews really happen */
export const interviewDays = (ev: EventDef) => rangeDays(ev).filter((d) => !ev.closedDays.includes(dateKey(d)))

export const isInterviewDay = (ev: EventDef, d: Date) => {
  const day = startOfDay(d)
  return interviewDays(ev).some((x) => x.getTime() === day.getTime())
}

/** "10–19 ธ.ค." or "28 พ.ย. – 5 ธ.ค." */
export function formatRange(fromIsoStr: string, toIsoStr: string) {
  const a = fromIso(fromIsoStr)
  const b = fromIso(toIsoStr)
  if (a.getTime() === b.getTime()) return `${a.getDate()} ${MONTHS_SHORT_TH[a.getMonth()]}`
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) {
    return `${a.getDate()}–${b.getDate()} ${MONTHS_SHORT_TH[b.getMonth()]}`
  }
  return `${a.getDate()} ${MONTHS_SHORT_TH[a.getMonth()]} – ${b.getDate()} ${MONTHS_SHORT_TH[b.getMonth()]}`
}

// ---------- slots ----------

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
const fromMin = (t: number) => `${pad(Math.floor(t / 60))}:${pad(t % 60)}`

type GridParams = Pick<EventDef, 'dayStart' | 'dayEnd' | 'lunch' | 'minutes'>

/** rest between one interview and the next, on top of the interview's own minutes */
export const BREAK_MINUTES = 5

/** the time grid of one interview day */
export function timeGrid(ev: GridParams): Pick<Slot, 'time' | 'end' | 'queue' | 'period'>[] {
  const start = toMin(ev.dayStart)
  const end = toMin(ev.dayEnd)
  const step = ev.minutes
  if (!Number.isFinite(start) || !Number.isFinite(end) || !(step > 0)) return []
  const out: Pick<Slot, 'time' | 'end' | 'queue' | 'period'>[] = []
  let t = start
  while (t + step <= end && out.length < 100) {
    if (ev.lunch && t < LUNCH_END && t + step > LUNCH_START) {
      // a slot that would run into lunch moves to after it
      t = LUNCH_END
      continue
    }
    out.push({ time: fromMin(t), end: fromMin(t + step), queue: out.length + 1, period: t < LUNCH_START ? 'morning' : 'afternoon' })
    t += step + BREAK_MINUTES
  }
  return out
}

/** slots of one day, all free; [] when it is not an interview day. Bookings are applied by the store. */
export function slotsOfDay(ev: EventDef, d: Date): Slot[] {
  if (!isInterviewDay(ev, d)) return []
  return timeGrid(ev).map((s) => ({ ...s, taken: false, left: ev.capacity }))
}

/** how big an event is: used for the live preview and the admin table */
export function sizeOf(ev: EventDef | EventInput) {
  const perDay = timeGrid(ev).length
  const days = rangeDays(ev).filter((d) => !ev.closedDays.includes(dateKey(d))).length
  return { perDay, days, seats: perDay * days * ev.capacity }
}

// ---------- validation ----------

/** returns the first problem in Thai, or null when the event can be saved */
export function validateEvent(v: EventInput): string | null {
  if (!v.name.trim()) return 'กรุณากรอกชื่อภาค'
  if (!v.bu) return 'กรุณาเลือก BU'
  if (![v.bookFrom, v.bookUntil, v.interviewFrom, v.interviewTo].every(validIso)) return 'กรุณาเลือกวันที่ให้ครบ'
  if (v.bookFrom > v.bookUntil) return 'วันเปิดจองต้องไม่หลังวันปิดจอง'
  if (v.interviewFrom > v.interviewTo) return 'วันเริ่มสัมภาษณ์ต้องไม่หลังวันสิ้นสุด'
  if (fromIso(v.interviewTo).getTime() - fromIso(v.interviewFrom).getTime() > MAX_RANGE_DAYS * 864e5) {
    return `ช่วงสัมภาษณ์ยาวได้ไม่เกิน ${MAX_RANGE_DAYS} วัน`
  }
  if (!/^\d{2}:\d{2}$/.test(v.dayStart) || !/^\d{2}:\d{2}$/.test(v.dayEnd)) return 'กรุณาเลือกเวลาเริ่มและเวลาเลิก'
  if (toMin(v.dayStart) >= toMin(v.dayEnd)) return 'เวลาเลิกต้องอยู่หลังเวลาเริ่ม'
  if (!Number.isInteger(v.minutes) || v.minutes < 10 || v.minutes > 180) return 'เวลาต่อคิวต้องอยู่ระหว่าง 10–180 นาที'
  if (!Number.isInteger(v.capacity) || v.capacity < 1 || v.capacity > 20) return 'จำนวนคนต่อคิวต้องอยู่ระหว่าง 1–20 คน'
  if (timeGrid(v).length === 0) return 'ช่วงเวลาในหนึ่งวันสั้นเกินไปสำหรับเวลาต่อคิวที่เลือก'
  if (rangeDays(v).length === 0) return 'ช่วงสัมภาษณ์ไม่มีวันทำการ (จันทร์–ศุกร์) เลย'
  return null
}

/** "15 ธ.ค. เวลา 10:00 น." */
export function formatAnnounceAt(at: number) {
  const d = new Date(at)
  return `${d.getDate()} ${MONTHS_SHORT_TH[d.getMonth()]} เวลา ${pad(d.getHours())}:${pad(d.getMinutes())} น.`
}
