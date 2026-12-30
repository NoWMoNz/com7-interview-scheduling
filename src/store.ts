// ---------- Data shared by the candidate flow and the admin area ----------
// Supabase is the source of truth. This module keeps an in-memory copy of what the signed-in person may read
// (Row Level Security decides that), so every screen reads synchronously. Writes change the copy at once and
// go to the server in the background; changes other people make arrive through Realtime and refresh the copy.

import { useSyncExternalStore } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { addDays, dateKey, interviewDateTime, startOfDay, today, type DayStatus, type Slot } from './data'
import type { Application } from './application'
import { fromIso, interviewDays, slotsOfDay, type EventDef, type EventEdit, type EventInput } from './events'
import { CANDIDATE_STORAGE_KEY, area, staffEmail, supabase } from './supabase'
import { hasRegion, splitRegions, worksOn } from './regions'
import { fitsBu, toBu, type BuOrAny } from '../supabase/functions/_shared/bu'
import type { Prefill } from './prefill'
import type { HrNotes, Slip } from '../supabase/functions/_shared/person'
import type { Quota } from './quota'

export type Result = 'pending' | 'pass' | 'fail'
export type InterviewStatus = 'waiting' | 'done' | 'noshow'

export type Account = {
  name: string
  phone: string
  email: string
  university: string
  major: string
  createdAt?: number
  result?: Result
  reason?: string
  reviewedAt?: number
  /** the shop a passed candidate goes to (set together with a pass) */
  store?: Shop
  /** the region and BU on HR's sheet, which their booking is held to (only admins read it) */
  sheet?: SheetPlace
}

export type SheetPlace = { region: string; bu: BuOrAny }

/** a shop from HR's zone file: ID, full name and BU, nothing else */
export type Shop = { id: string; name: string; bu: string }

export type Booking = {
  email: string
  eventId: string
  date: string // dateKey()
  time: string
  end: string
  queue: number
  note: string
  status: InterviewStatus
  bookedAt: number
  /** a link HR attached by hand; it wins over the automatic room */
  link?: string
  /** the Google Meet room made automatically for this booking */
  meetUrl?: string
  /** where making (or moving) that room stands */
  meetStatus?: MeetStatus
}

export type MeetStatus = 'pending' | 'ready' | 'failed'

export type Role = 'admin' | 'manager'

/** HR staff and interviewers (their passwords live in Supabase Auth, never here) */
export type Staff = {
  userId: string
  username: string
  name: string
  role: Role
  title: string
  /** the region (ภาค) an interviewer works in; '' for HR */
  region: string
  /** the BU an interviewer works for; '' = any (and for HR) */
  bu: BuOrAny
  /** where the interview invitations go (Google Calendar); optional */
  email?: string
  createdAt: number
}

type Review = { result: Result; reason: string; reviewedAt?: number; store?: Shop }

type Table = 'events' | 'slot_usage' | 'candidates' | 'reviews' | 'bookings' | 'applications' | 'staff' | 'event_interviewers' | 'roster_status'
const PUBLIC: Table[] = ['events', 'slot_usage']
const ALL: Table[] = ['events', 'slot_usage', 'candidates', 'reviews', 'bookings', 'applications', 'staff', 'event_interviewers']
/** what a page loads. The sheet's region and BU are for HR only, and Realtime does not carry them (see queue) */
const LOADED: Table[] = area === 'staff' ? [...ALL, 'roster_status'] : ALL

const state = {
  ready: false,
  userId: null as string | null,
  /** the email of the session found when the page opened (a reload keeps the session) */
  bootEmail: null as string | null,
  events: [] as EventDef[],
  candidates: [] as Account[],
  reviews: new Map<string, Review>(),
  /** email → where HR's sheet places them (admins only) */
  places: new Map<string, SheetPlace>(),
  bookings: [] as Booking[],
  applications: [] as Application[],
  staff: [] as Staff[],
  /** the interviewers invited to every interview of a region: event id → staff user ids (staff only) */
  interviewers: new Map<string, string[]>(),
  /** seats taken per slot, keyed `${eventId}|${date}|${time}`: counts everyone, not just who this person can see */
  seats: new Map<string, number>(),
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const lower = (s: string) => s.trim().toLowerCase()
const ms = (iso: string | null | undefined) => (iso ? Date.parse(iso) : undefined)
const isoOf = (n: number | undefined) => (n === undefined ? null : new Date(n).toISOString())
const seatKey = (eventId: string, date: string, time: string) => `${eventId}|${date}|${time}`

// ---------- change notification ----------

const listeners = new Set<() => void>()
const errorListeners = new Set<(message: string) => void>()

function emit() {
  snapshot = null
  listeners.forEach((cb) => cb())
}

/** screens show a toast when a background save fails */
export function onStoreError(cb: (message: string) => void) {
  errorListeners.add(cb)
  return () => {
    errorListeners.delete(cb)
  }
}

function report(message: string) {
  errorListeners.forEach((cb) => cb(message))
}

/** run a write on the server; on failure tell the person and put the copy back to what the server has */
async function remote(run: () => PromiseLike<{ error: { message: string } | null }>, refresh: Table[], message = 'บันทึกไม่สำเร็จ ลองอีกครั้ง') {
  try {
    const { error } = await run()
    if (!error) return
    console.error(error)
    if (error.message.includes('slot_full')) report('คิวนี้เต็มแล้ว เลือกคิวอื่นแทน')
    else if (error.message.includes('interviewer_bu')) report('เพิ่มผู้สัมภาษณ์ไม่ได้ ต้องเป็น BU เดียวกับอีเวนต์')
    else report(message)
  } catch (e) {
    console.error(e)
    report('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ลองอีกครั้ง')
  }
  await reload(refresh)
}

// ---------- rows ↔ app objects ----------

type EventRow = {
  id: string
  name: string
  bu: string
  book_from: string
  book_until: string
  interview_from: string
  interview_to: string
  day_start: string
  day_end: string
  lunch: boolean
  minutes: number
  capacity: number
  active: boolean
  closed_days: string[]
  announce_at: string | null
  edits: EventEdit[]
  created_at: string
}

const toEvent = (r: EventRow): EventDef => ({
  id: r.id,
  name: r.name,
  bu: toBu(r.bu),
  bookFrom: r.book_from,
  bookUntil: r.book_until,
  interviewFrom: r.interview_from,
  interviewTo: r.interview_to,
  dayStart: r.day_start,
  dayEnd: r.day_end,
  lunch: r.lunch,
  minutes: r.minutes,
  capacity: r.capacity,
  active: r.active,
  closedDays: r.closed_days ?? [],
  announceAt: ms(r.announce_at),
  createdAt: ms(r.created_at) ?? Date.now(),
  edits: r.edits ?? [],
})

/** only the keys present in the patch are sent (an announceAt set to undefined clears it) */
function eventRow(p: Partial<EventDef>): Partial<EventRow> {
  const r: Partial<EventRow> = {}
  if ('id' in p && p.id !== undefined) r.id = p.id
  if (p.name !== undefined) r.name = p.name
  if (p.bu !== undefined) r.bu = p.bu
  if (p.bookFrom !== undefined) r.book_from = p.bookFrom
  if (p.bookUntil !== undefined) r.book_until = p.bookUntil
  if (p.interviewFrom !== undefined) r.interview_from = p.interviewFrom
  if (p.interviewTo !== undefined) r.interview_to = p.interviewTo
  if (p.dayStart !== undefined) r.day_start = p.dayStart
  if (p.dayEnd !== undefined) r.day_end = p.dayEnd
  if (p.lunch !== undefined) r.lunch = p.lunch
  if (p.minutes !== undefined) r.minutes = p.minutes
  if (p.capacity !== undefined) r.capacity = p.capacity
  if (p.active !== undefined) r.active = p.active
  if (p.closedDays !== undefined) r.closed_days = p.closedDays
  if ('announceAt' in p) r.announce_at = isoOf(p.announceAt)
  if (p.edits !== undefined) r.edits = p.edits
  if (p.createdAt !== undefined) r.created_at = new Date(p.createdAt).toISOString()
  return r
}

type BookingRow = {
  email: string
  event_id: string
  date: string
  time: string
  end_time: string
  queue: number
  note: string
  status: InterviewStatus
  booked_at: string
  link: string | null
  meet_url: string | null
  meet_status: MeetStatus | null
}

const toBooking = (r: BookingRow): Booking => ({
  email: r.email,
  eventId: r.event_id,
  date: r.date,
  time: r.time,
  end: r.end_time,
  queue: r.queue,
  note: r.note,
  status: r.status,
  bookedAt: ms(r.booked_at) ?? Date.now(),
  link: r.link ?? undefined,
  meetUrl: r.meet_url ?? undefined,
  meetStatus: r.meet_status ?? undefined,
})

function bookingRow(p: Partial<Booking>): Partial<BookingRow> {
  const r: Partial<BookingRow> = {}
  if (p.eventId !== undefined) r.event_id = p.eventId
  if (p.date !== undefined) r.date = p.date
  if (p.time !== undefined) r.time = p.time
  if (p.end !== undefined) r.end_time = p.end
  if (p.queue !== undefined) r.queue = p.queue
  if (p.note !== undefined) r.note = p.note
  if (p.status !== undefined) r.status = p.status
  if ('link' in p) r.link = p.link ?? null
  return r
}

// ---------- loading ----------

/** Supabase answers with 1,000 rows at most and does not say it stopped there: ask page by page (the query needs a fixed order) */
const PAGE = 1000
type Failure = { message: string }
async function everyRow<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: Failure | null }>,
): Promise<{ data: T[]; error: null } | { data: null; error: Failure }> {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1)
    if (error) return { data: null, error }
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) return { data: rows, error: null }
  }
}

/** false when the server could not be asked: the copy keeps what it had */
async function load(t: Table): Promise<boolean> {
  let failed: Failure | null = null
  if (!PUBLIC.includes(t) && !state.userId) {
    if (t === 'candidates') state.candidates = []
    if (t === 'reviews') state.reviews = new Map()
    if (t === 'bookings') state.bookings = []
    if (t === 'applications') state.applications = []
    if (t === 'staff') state.staff = []
    if (t === 'event_interviewers') state.interviewers = new Map()
    if (t === 'roster_status') state.places = new Map()
    return true
  }
  switch (t) {
    case 'events': {
      const { data, error } = await supabase.from('events').select('*')
      failed = error
      if (!error) state.events = (data as EventRow[]).map(toEvent).sort((a, b) => a.createdAt - b.createdAt)
      break
    }
    case 'slot_usage': {
      const { data, error } = await everyRow((from, to) =>
        supabase.from('slot_usage').select('event_id, date, time, taken').gt('taken', 0).order('event_id').order('date').order('time').range(from, to),
      )
      failed = error
      if (!error) state.seats = new Map(data.map((r) => [seatKey(r.event_id, r.date, r.time), r.taken as number]))
      break
    }
    case 'candidates': {
      const { data, error } = await everyRow((from, to) =>
        supabase.from('candidates').select('email, name, phone, university, major, created_at').order('email').range(from, to),
      )
      failed = error
      if (!error) {
        state.candidates = data
          .map((r) => ({ email: r.email, name: r.name, phone: r.phone, university: r.university, major: r.major, createdAt: ms(r.created_at) }))
          .sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0))
      }
      break
    }
    case 'reviews': {
      // a candidate reads only the result, from a table of its own: the reason and the shop are for HR
      if (area === 'candidate') {
        const { data, error } = await supabase.from('review_results').select('email, result, reviewed_at, shop')
        failed = error
        if (!error) {
          // only the shop's name reaches the candidate: not its ID, and never HR's reason
          state.reviews = new Map(
            data.map((r) => [r.email, { result: r.result as Result, reason: '', reviewedAt: ms(r.reviewed_at), store: r.shop ? { id: '', name: r.shop, bu: '' } : undefined }]),
          )
        }
        break
      }
      const { data, error } = await everyRow((from, to) =>
        supabase.from('reviews').select('email, result, reason, reviewed_at, store_id, stores(name, bu)').order('email').range(from, to),
      )
      failed = error
      if (!error) {
        state.reviews = new Map(
          data.map((r) => {
            const s = (Array.isArray(r.stores) ? r.stores[0] : r.stores) as { name: string; bu: string } | null
            const store = r.store_id && s ? { id: r.store_id as string, name: s.name, bu: s.bu } : undefined
            return [r.email, { result: r.result as Result, reason: r.reason, reviewedAt: ms(r.reviewed_at), store }]
          }),
        )
      }
      break
    }
    case 'bookings': {
      const { data, error } = await everyRow((from, to) => supabase.from('bookings').select('*').order('email').range(from, to))
      failed = error
      if (!error) state.bookings = (data as BookingRow[]).map(toBooking).sort((a, b) => a.bookedAt - b.bookedAt)
      break
    }
    case 'applications': {
      const { data, error } = await everyRow((from, to) => supabase.from('applications').select('email, data').order('email').range(from, to))
      failed = error
      if (!error) {
        state.applications = data.map((r) => {
          const a = r.data as Application
          return { ...a, email: r.email, meetEmail: typeof a.meetEmail === 'string' ? a.meetEmail : undefined }
        })
      }
      break
    }
    case 'staff': {
      const { data, error } = await supabase.from('staff').select('*')
      failed = error
      if (!error) {
        state.staff = data.map((r) => ({
          userId: r.user_id,
          username: r.username,
          name: r.name,
          role: r.role as Role,
          title: r.title,
          region: r.region,
          bu: toBu(r.bu),
          email: r.email ?? undefined,
          createdAt: ms(r.created_at) ?? Date.now(),
        }))
      }
      break
    }
    case 'event_interviewers': {
      const { data, error } = await everyRow((from, to) =>
        supabase.from('event_interviewers').select('event_id, staff_id').order('event_id').order('staff_id').range(from, to),
      )
      failed = error
      if (!error) {
        const m = new Map<string, string[]>()
        for (const r of data) m.set(r.event_id, [...(m.get(r.event_id) ?? []), r.staff_id])
        state.interviewers = m
      }
      break
    }
    case 'roster_status': {
      const { data, error } = await everyRow((from, to) => supabase.from('roster_status').select('email, region, bu').order('email').range(from, to))
      failed = error
      if (!error) state.places = new Map(data.map((r) => [lower(r.email), { region: r.region, bu: toBu(r.bu) }]))
      break
    }
  }
  if (failed) console.error(failed)
  return !failed
}

/** answers with the tables that could not be read */
async function reload(tables: Table[] = LOADED): Promise<Table[]> {
  const ok = await Promise.all(
    tables.map((t) =>
      load(t).catch((e) => {
        console.error(e)
        return false
      }),
    ),
  )
  emit()
  return tables.filter((_, i) => !ok[i])
}

/** fetch again from the server, e.g. when a scheduled announcement time arrives */
export const refresh = (tables: Table[] = LOADED) => reload(tables)

// ---------- realtime ----------

let channel: RealtimeChannel | null = null
const pending = new Set<Table>()
let timer: number | undefined

function queue(t: Table) {
  pending.add(t)
  // a candidate's result becomes readable when the event is announced
  if (t === 'events') pending.add('reviews')
  // someone new signed in: the sheet was read for them just before
  if (t === 'candidates' && area === 'staff') pending.add('roster_status')
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    const tables = [...pending]
    pending.clear()
    void reload(tables)
  }, 120)
}

function listen() {
  if (channel) void supabase.removeChannel(channel)
  channel = supabase.channel(`store-${state.userId ?? 'guest'}-${Date.now()}`)
  for (const t of ALL) channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => queue(t))
  // where a candidate's result comes from (see load)
  if (area === 'candidate') channel.on('postgres_changes', { event: '*', schema: 'public', table: 'review_results' }, () => queue('reviews'))
  channel.subscribe()
}

/** the load that goes with the person signed in now; answers with the tables that could not be read */
let firstLoad: Promise<Table[]> | null = null

/** a sign-in is announced twice, by the call that made it and by the auth listener: both wait for the same load */
function setUser(id: string | null): Promise<Table[]> {
  if (id === state.userId && firstLoad) return firstLoad
  state.userId = id
  listen()
  return (firstLoad = reload())
}

/** load what this visitor may see, then follow changes. Resolves once the first load is in. */
export async function initStore() {
  const { data } = await supabase.auth.getSession()
  state.userId = data.session?.user.id ?? null
  state.bootEmail = data.session?.user.email ?? null
  supabase.auth.onAuthStateChange((_event, session) => {
    const id = session?.user.id ?? null
    // never call Supabase inside this callback: defer it
    if (id !== state.userId) window.setTimeout(() => void setUser(id), 0)
  })
  listen()
  await (firstLoad = reload())
  state.ready = true
  emit()
  // a tab that slept may have missed changes
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void reload()
  })
}

// ---------- sign in ----------

export type AuthError = 'invalid' | 'exists' | 'network'

const authFailure = (error: { status?: number; code?: string }): AuthError =>
  error.code === 'invalid_credentials' || error.status === 400 ? 'invalid' : 'network'

export type EnterResult =
  | ({ status: 'in'; email: string; phone: string; person: Prefill } & Slip)
  | ({ status: 'waiting' | 'failed' | 'contact' } & Slip)
  | { status: 'not_found' | 'limited' | 'unavailable' }

/** what must be known about a candidate before the page can tell where they are */
const ENTRY_NEEDS: Table[] = ['candidates', 'bookings', 'applications']

/**
 * The way in for candidates: national ID + the phone number on HR's applicant sheet. The server announces HR's result
 * and, for someone who passed, hands back a one-time token that this turns into a session.
 */
export async function enterSite(nationalId: string, phone: string): Promise<EnterResult> {
  try {
    const { data, error } = await supabase.functions.invoke('enter', { body: { nationalId, phone } })
    if (error || !data?.status) return { status: 'unavailable' }
    if (data.status !== 'in') return data as EnterResult
    state.bootEmail = null // a fresh sign-in replaces whatever session the page opened with
    const signed = await supabase.auth.verifyOtp({ token_hash: data.token, type: 'email' })
    const user = signed.data.user
    if (signed.error || !user?.email) return { status: 'unavailable' }
    // a failed read is not "no booking yet": going on would show a booked candidate an empty start, or a blank form over their own answers
    let missing = (await setUser(user.id)).filter((t) => ENTRY_NEEDS.includes(t))
    if (missing.length) missing = await reload(missing)
    if (missing.length || !findAccount(user.email)) {
      await signOut()
      return { status: 'unavailable' }
    }
    const { name, school, ta, absent, phone: tel, person } = data
    return { status: 'in', name, school, ta, absent, email: user.email, phone: tel, person: person as Prefill }
  } catch {
    return { status: 'unavailable' }
  }
}

/** HR's interview notes on a candidate from the applicant sheet (staff only); null when there are none or they cannot be read */
export async function findHrNotes(email: string): Promise<HrNotes | null> {
  try {
    const { data, error } = await supabase.functions.invoke('roster-notes', { body: { email } })
    return error ? null : ((data?.notes as HrNotes | undefined) ?? null)
  } catch {
    return null
  }
}

export async function signInStaff(username: string, password: string): Promise<Staff | AuthError> {
  const { data, error } = await supabase.auth.signInWithPassword({ email: staffEmail(username), password })
  if (error || !data.user) return error ? authFailure(error) : 'network'
  await setUser(data.user.id)
  const me = state.staff.find((s) => s.userId === data.user.id)
  if (!me) {
    await signOut()
    return 'invalid'
  }
  return me
}

/** a candidate who was already signed in when the page opened: the session survives a reload, so the page picks up where they were. Only meant for the first paint. */
export function restoredCandidate(): { name: string; email: string } | null {
  const acc = state.bootEmail ? findAccount(state.bootEmail) : undefined
  return acc ? { name: firstName(acc.name), email: acc.email } : null
}

export async function signOut() {
  state.bootEmail = null
  const { error } = await supabase.auth.signOut()
  // offline, Supabase keeps the saved session when it cannot reach the server: drop it here, or a reload would sign the candidate back in
  if (error && area === 'candidate') localStorage.removeItem(CANDIDATE_STORAGE_KEY)
  await setUser(null)
}

// ---------- accounts ----------

const withPlace = (a: Account): Account => {
  const sheet = state.places.get(lower(a.email))
  return sheet ? { ...a, sheet } : a
}

const withReview = (a: Account): Account => {
  const r = state.reviews.get(lower(a.email))
  return r ? { ...a, result: r.result, reason: r.reason, reviewedAt: r.reviewedAt, store: r.store } : a
}

const shopCache = new Map<string, Shop | null>()

/** looks a shop up by its ID (staff only); null when there is no such shop, undefined when it could not be asked */
export async function findShop(id: string): Promise<Shop | null | undefined> {
  const key = id.trim()
  if (!/^\d{1,10}$/.test(key)) return null
  if (shopCache.has(key)) return shopCache.get(key)
  try {
    const { data, error } = await supabase.from('stores').select('id, name, bu').eq('id', key).maybeSingle()
    if (error) return undefined
    shopCache.set(key, data)
    return data
  } catch {
    return undefined
  }
}

/**
 * A shop's trainee places (staff only), not counting `email`, the person being decided. Asked every time: other
 * interviewers fill places too. undefined when it could not be asked.
 */
export async function findQuota(storeId: string, email: string): Promise<Quota | undefined> {
  try {
    // the drawer stays open while this is asked, so it must not hang
    const { data, error } = await supabase.rpc('store_quota', { p_store: storeId, p_email: email }).abortSignal(AbortSignal.timeout(8000))
    return error ? undefined : (data as Quota[])[0]
  } catch {
    return undefined
  }
}

export const findAccount = (email: string) => {
  const a = state.candidates.find((x) => same(x.email, email))
  return a && withReview(a)
}

/** HR's decision on a candidate, stamped with when it was made. A pass names the shop; any other result clears it. */
export function reviewAccount(email: string, result: Result, reason: string, shop?: Shop) {
  const reviewedAt = Date.now()
  const store = result === 'pass' ? shop : undefined
  state.reviews.set(lower(email), { result, reason, reviewedAt, store })
  emit()
  void remote(
    () =>
      supabase
        .from('reviews')
        .upsert({ email: lower(email), result, reason, reviewed_at: new Date(reviewedAt).toISOString(), store_id: store?.id ?? null }),
    ['reviews'],
  )
}

/** the name used in greetings: first word of the full name */
export const firstName = (full: string) => full.trim().split(/\s+/)[0] || 'ผู้สมัคร'

// ---------- events ----------

export const newEventId = () => `evt-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`

export const findEvent = (id: string) => state.events.find((e) => e.id === id)

/** an event's save still in flight: its interviewers wait for it, since the server checks them against the event's BU */
const eventWrites = new Map<string, Promise<void>>()

function writeEvent(id: string, write: Promise<void>) {
  eventWrites.set(id, write)
  void write.finally(() => {
    if (eventWrites.get(id) === write) eventWrites.delete(id)
  })
}

export function createEvent(input: EventInput): EventDef {
  const ev: EventDef = { ...input, id: newEventId(), createdAt: Date.now(), edits: [] }
  state.events = [...state.events, ev]
  emit()
  writeEvent(ev.id, remote(() => supabase.from('events').insert(eventRow(ev)), ['events']))
  return ev
}

export const interviewersOf = (eventId: string) => state.interviewers.get(eventId) ?? []

/** HR picks who interviews for a region: they are invited to every interview of it (their Calendar gets the event) */
export async function setInterviewers(eventId: string, staffIds: string[]) {
  const before = state.interviewers.get(eventId) ?? []
  const add = staffIds.filter((id) => !before.includes(id))
  const drop = before.filter((id) => !staffIds.includes(id))
  if (add.length === 0 && drop.length === 0) return
  state.interviewers = new Map(state.interviewers).set(eventId, staffIds)
  emit()
  await eventWrites.get(eventId)
  if (add.length) await remote(() => supabase.from('event_interviewers').insert(add.map((staff_id) => ({ event_id: eventId, staff_id }))), ['event_interviewers'])
  if (drop.length) await remote(() => supabase.from('event_interviewers').delete().eq('event_id', eventId).in('staff_id', drop), ['event_interviewers'])
}

export function updateEvent(id: string, patch: Partial<EventDef>) {
  state.events = state.events.map((e) => (e.id === id ? { ...e, ...patch } : e))
  emit()
  writeEvent(id, remote(() => supabase.from('events').update(eventRow(patch)).eq('id', id), ['events']))
}

/** an edit HR made through the event form or switch: saved together with who made it, when and why */
export function editEvent(id: string, patch: Partial<EventInput>, edit: Omit<EventEdit, 'at'>) {
  const ev = findEvent(id)
  if (!ev) return
  updateEvent(id, { ...patch, edits: [...(ev.edits ?? []), { ...edit, at: Date.now() }] })
}

/** deleting is only allowed while nobody has booked: returns false (and does nothing) otherwise */
export function removeEvent(id: string): boolean {
  if (state.bookings.some((b) => b.eventId === id)) return false
  state.events = state.events.filter((e) => e.id !== id)
  emit()
  void remote(() => supabase.from('events').delete().eq('id', id), ['events'])
  return true
}

// ---------- availability (what a candidate can book) ----------

/** candidates can book from tomorrow on */
export const earliestBookable = () => addDays(today(), 1)

/** slots of a day with seats taken by other candidates removed (your own booking never blocks you) */
export function slotsForEvent(ev: EventDef, d: Date, email?: string): Slot[] {
  const key = dateKey(d)
  const mine = email ? findBooking(email) : undefined
  return slotsOfDay(ev, d).map((s) => {
    let taken = state.seats.get(seatKey(ev.id, key, s.time)) ?? 0
    if (mine && mine.eventId === ev.id && mine.date === key && mine.time === s.time) taken--
    const left = Math.max(0, ev.capacity - taken)
    return { ...s, left, taken: left === 0 }
  })
}

export const bookableDays = (ev: EventDef) => interviewDays(ev).filter((d) => d >= earliestBookable())

export function dayStatusForEvent(ev: EventDef, d: Date, email?: string): DayStatus {
  const day = startOfDay(d)
  if (day < earliestBookable()) return 'closed'
  const slots = slotsForEvent(ev, day, email)
  if (slots.length === 0) return 'closed'
  return slots.some((s) => !s.taken) ? 'open' : 'full'
}

export type EventState = 'open' | 'full' | 'upcoming' | 'ended'

/** how an event looks to a candidate */
export function eventAvailability(ev: EventDef, email?: string): { state: EventState; left: number } {
  const now = today()
  const days = bookableDays(ev)
  if (now > fromIso(ev.bookUntil) || days.length === 0) return { state: 'ended', left: 0 }
  if (now < fromIso(ev.bookFrom)) return { state: 'upcoming', left: 0 }
  const left = days.reduce((sum, d) => sum + slotsForEvent(ev, d, email).reduce((n, s) => n + s.left, 0), 0)
  return { state: left > 0 ? 'open' : 'full', left }
}

// ---------- bookings (one active booking per candidate) ----------

export const findBooking = (email: string) => state.bookings.find((b) => same(b.email, email))

/** a candidate cannot cancel or move a booking once the interview is this close */
export const CANCEL_LOCK_MS = 24 * 3600e3

/**
 * What the applicant sheet allows the signed-in candidate: `region` is the only region they may book ('' = any, HR
 * has not placed them yet, or they are not on the sheet yet) and `bu` the only BU ('' = either: HQ or blank). The sheet is read live; the answer is also what
 * book_slot checks on the server.
 */
export type RosterCheck =
  | { status: 'ok'; region: string; bu: BuOrAny }
  | { status: 'failed' | 'not_passed' | 'no_id' | 'unavailable' }

export async function checkRoster(): Promise<RosterCheck> {
  try {
    const { data, error } = await supabase.functions.invoke('roster-check', { body: {} })
    if (error || !data?.status) return { status: 'unavailable' }
    if (data.status === 'ok') return { status: 'ok', region: typeof data.region === 'string' ? data.region : '', bu: toBu(data.bu) }
    return ['failed', 'not_passed', 'no_id'].includes(data.status) ? { status: data.status } : { status: 'unavailable' }
  } catch {
    return { status: 'unavailable' }
  }
}

/** 'region' = the sheet places them in another region or BU */
export type BookError = 'full' | 'closed' | 'locked' | 'failed' | 'region' | 'rejected' | 'unchecked' | 'day'

/** a candidate books (or moves) their own queue. The server checks the seat is still free and the applicant sheet. */
export async function saveBooking(b: Booking): Promise<BookError | null> {
  // read the sheet again right before booking: book_slot only trusts a fresh check
  await checkRoster()
  try {
    const { error } = await supabase.rpc('book_slot', {
      p_event_id: b.eventId,
      p_date: b.date,
      p_time: b.time,
      p_end: b.end,
      p_queue: b.queue,
      p_note: b.note,
    })
    if (error) {
      await reload(['slot_usage', 'bookings', 'events'])
      if (error.message.includes('day_closed')) return 'day'
      return error.message.includes('slot_full')
        ? 'full'
        : error.message.includes('event_closed')
          ? 'closed'
          : error.message.includes('too_late')
            ? 'locked'
            : /roster_(region|bu)/.test(error.message)
              ? 'region'
              : /roster_(failed|not_passed)/.test(error.message)
                ? 'rejected'
                : error.message.includes('roster_unchecked')
                  ? 'unchecked'
                  : 'failed'
    }
  } catch {
    return 'failed'
  }
  await reload(['bookings', 'reviews', 'slot_usage'])
  return null
}

export function updateBooking(email: string, patch: Partial<Booking>) {
  state.bookings = state.bookings.map((b) => (same(b.email, email) ? { ...b, ...patch } : b))
  emit()
  void remote(() => supabase.from('bookings').update(bookingRow(patch)).eq('email', lower(email)), ['bookings', 'slot_usage'])
}

/** HR moves a candidate to another event (and a slot in it); their saved decision stays */
export function moveBooking(email: string, eventId: string, date: string, slot: Pick<Slot, 'time' | 'end' | 'queue'>) {
  updateBooking(email, { eventId, date, time: slot.time, end: slot.end, queue: slot.queue, status: 'waiting' })
  const ev = findEvent(eventId)
  const app = findApplication(email)
  if (ev && app) void saveApplication(email, { ...app, positionType: ev.name, positionApplied: '' })
}

/**
 * A candidate cancels their own booking. Resolves false when the server refused (the interview is inside the
 * 24 hours, or the booking was already gone): a refused delete is not an error to the database, it just removes nothing.
 */
export async function removeBooking(email: string): Promise<boolean> {
  state.bookings = state.bookings.filter((b) => !same(b.email, email))
  emit()
  try {
    const { data, error } = await supabase.from('bookings').delete().eq('email', lower(email)).select('email')
    if (!error && data.length > 0) {
      await reload(['slot_usage'])
      return true
    }
    if (error) console.error(error)
  } catch (e) {
    console.error(e)
  }
  await reload(['bookings', 'slot_usage']) // put the booking back on screen
  return false
}

// ---------- applications: a candidate's profile (filled at registration) plus the job answers of their latest booking ----------

export const findApplication = (email: string) => state.applications.find((a) => same(a.email, email))

/** saved on the server first, then on screen: false (and a message to the person) when it was not saved, so a form can stay open with its answers */
export async function saveApplication(email: string, a: Application): Promise<boolean> {
  const row = { ...a, email: lower(email) }
  try {
    const { error } = await supabase.from('applications').upsert({ email: lower(email), data: row, updated_at: new Date().toISOString() })
    if (error) throw error
  } catch (e) {
    console.error(e)
    report('บันทึกใบสมัครไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง')
    return false
  }
  state.applications = [...state.applications.filter((x) => !same(x.email, email)), row]
  emit()
  return true
}

/** attach one link to several bookings; `undefined` goes back to the automatic room */
export function setLinks(emails: string[], link: string | undefined) {
  const picked = emails.map(lower)
  state.bookings = state.bookings.map((b) => (picked.includes(lower(b.email)) ? { ...b, link } : b))
  emit()
  void remote(() => supabase.from('bookings').update({ link: link ?? null }).in('email', picked), ['bookings'])
}

/** the link a candidate actually uses: HR's if attached, else the automatic Meet room; '' while there is none yet */
export const linkFor = (b: Pick<Booking, 'link' | 'meetUrl'>) => b.link || b.meetUrl || ''

/** what to show in place of a link that isn't there yet */
export const noLinkLabel = (b: Pick<Booking, 'meetStatus'> | undefined) =>
  b?.meetStatus === 'failed' ? 'สร้างห้อง Meet ไม่สำเร็จ แนบลิงก์เองได้' : 'กำลังสร้างห้อง Meet'

/** for display: drop the protocol */
export const shortLink = (url: string) => url.replace(/^https?:\/\//, '')

// ---------- resume files (private bucket: the candidate and staff can read, only the candidate can write) ----------

const resumePath = (email: string) => `${lower(email)}/resume.pdf`

export async function uploadResume(email: string, file: Blob): Promise<boolean> {
  const { error } = await supabase.storage.from('resumes').upload(resumePath(email), file, { upsert: true, contentType: 'application/pdf' })
  if (error) console.error(error)
  return !error
}

export async function downloadResume(email: string): Promise<Blob | null> {
  const { data, error } = await supabase.storage.from('resumes').download(resumePath(email))
  return error ? null : data
}

// ---------- announcing results ----------
// HR records each decision whenever; candidates see it only once their event is announced.

/** true once the event's announce time has come (an unset time means "not announced") */
export const isAnnounced = (ev: Pick<EventDef, 'announceAt'> | undefined, now = Date.now()) => !!ev?.announceAt && ev.announceAt <= now

/** open the results of an event now, or at a time in the future */
export const announceEvent = (id: string, at: number) => updateEvent(id, { announceAt: at })

/** take the results back: candidates see the waiting room again, saved decisions stay */
export const retractAnnouncement = (id: string) => updateEvent(id, { announceAt: undefined })

/** the interview time has passed, or HR marked it done (a no-show is neither) */
export const interviewHeld = (b: Pick<Booking, 'status' | 'date' | 'end'>, now = Date.now()) =>
  b.status === 'done' || (b.status === 'waiting' && interviewDateTime(parseKey(b.date), b.end).getTime() <= now)

/**
 * Whether this candidate sees a result now. Announcing an event is not enough on its own: someone HR has
 * decided on sees it, but someone undecided only sees "being considered" after they actually interviewed.
 * A no-show or an interview still ahead stays on the waiting-room screen.
 */
export const resultVisibleTo = (ev: Pick<EventDef, 'announceAt'> | undefined, b: Booking, result: Result, now = Date.now()) =>
  isAnnounced(ev, now) && (result !== 'pending' || interviewHeld(b, now))

// ---------- staff (accounts are made and changed by the staff-admin function, which holds the secret key) ----------

export const findStaff = (username: string) => state.staff.find((s) => same(s.username, username))

export type StaffError = 'signed_out' | 'missing' | 'exists' | 'last_admin' | 'self' | 'forbidden' | 'invalid' | 'network' | 'failed'

/** what the staff-admin function can answer that the screens have words for */
const STAFF_ANSWERS: string[] = ['missing', 'exists', 'last_admin', 'self', 'forbidden', 'invalid'] satisfies StaffError[]

async function staffAdmin(body: Record<string, unknown>): Promise<StaffError | null> {
  const { data, error } = await supabase.functions.invoke('staff-admin', { body })
  if (error) return 'network'
  if (data?.error === 'unauthorized') return 'signed_out'
  if (!data?.ok) return STAFF_ANSWERS.includes(data?.error) ? (data.error as StaffError) : 'failed'
  await reload(['staff'])
  return null
}

/** the signed-in staff member sets the email their own interview invitations go to */
export async function setMyEmail(email: string): Promise<'invalid' | 'network' | null> {
  try {
    const { data, error } = await supabase.rpc('set_my_email', { p_email: email })
    if (error) return 'network'
    if (!data) return 'invalid'
  } catch {
    return 'network'
  }
  await reload(['staff'])
  return null
}

/** an interviewer saves their own invitation email and regions: they join those regions' events and leave the others */
export async function setMyProfile(email: string, regions: string[]): Promise<'invalid' | 'network' | null> {
  try {
    const { data, error } = await supabase.rpc('set_my_profile', { p_email: email, p_regions: regions })
    if (error) return 'network'
    if (!data) return 'invalid'
  } catch {
    return 'network'
  }
  await reload() // other regions' candidates and bookings may now be visible, or no longer be
  return null
}

/** an interviewer joins the interviews of their BU's events in their regions (HR can still take them off an event) */
async function joinRegionEvents(username: string) {
  const s = findStaff(username)
  if (!s || s.role !== 'manager') return
  for (const ev of state.events) {
    const now = state.interviewers.get(ev.id) ?? []
    if (worksOn(s, ev) && !now.includes(s.userId)) await setInterviewers(ev.id, [...now, s.userId])
  }
}

/** a region HR unticks on the user page takes the interviewer off that region's events, a changed BU off the old BU's */
async function leaveRegionEvents(before: Staff, after: Pick<Staff, 'region' | 'bu'>) {
  const kept = splitRegions(after.region)
  for (const ev of state.events) {
    const now = state.interviewers.get(ev.id) ?? []
    if (!now.includes(before.userId)) continue
    const unticked = hasRegion(splitRegions(before.region), ev.name) && !hasRegion(kept, ev.name)
    if (unticked || !fitsBu(after.bu, ev.bu)) await setInterviewers(ev.id, now.filter((id) => id !== before.userId))
  }
}

export async function saveStaff(s: Omit<Staff, 'userId' | 'createdAt'> & { password: string }) {
  const problem = await staffAdmin({ action: 'create', ...s })
  if (!problem) await joinRegionEvents(s.username)
  return problem
}

export async function updateStaff(username: string, patch: Pick<Staff, 'name' | 'role' | 'title' | 'region' | 'bu' | 'email'> & { password?: string }) {
  const before = findStaff(username)
  const problem = await staffAdmin({ action: 'update', username, ...patch })
  // only when the region, the BU or the role was changed here: someone HR took off an event stays off
  if (!problem && (!same(before?.region ?? '', patch.region) || before?.bu !== patch.bu || before?.role !== patch.role)) {
    if (before && patch.role === 'manager') await leaveRegionEvents(before, patch)
    await joinRegionEvents(username)
  }
  return problem
}

export const removeStaff = (username: string) => staffAdmin({ action: 'delete', username })

export const parseKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// ---------- live snapshot for the screens ----------

type Snapshot = {
  ready: boolean
  userId: string | null
  accounts: Account[]
  bookings: Booking[]
  staff: Staff[]
  events: EventDef[]
  applications: Application[]
  /** event id → staff user ids invited to its interviews */
  interviewers: Map<string, string[]>
  /** changes whenever seat counts change: a dependency for anything built on slotsForEvent */
  seats: Map<string, number>
}
let snapshot: Snapshot | null = null

/** the school and major a candidate wrote in their application win over the ones the account was made with */
function withSchool(a: Account, app: Application | undefined): Account {
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  return app ? { ...a, university: text(app.institution) || a.university, major: text(app.major) || a.major } : a
}

function getSnapshot(): Snapshot {
  if (!snapshot) {
    const filed = new Map(state.applications.map((x) => [lower(x.email), x]))
    snapshot = {
      ready: state.ready,
      userId: state.userId,
      accounts: state.candidates.map((a) => withSchool(withPlace(withReview(a)), filed.get(lower(a.email)))),
      bookings: state.bookings,
      staff: state.staff,
      events: state.events,
      applications: state.applications,
      interviewers: state.interviewers,
      seats: state.seats,
    }
  }
  return snapshot
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

export const useStore = () => useSyncExternalStore(subscribe, getSnapshot)
