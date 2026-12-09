import { useMemo } from 'react'
import { addDays, dateKey, formatLong, WEEKDAYS_MIN_TH, today } from '../data'
import { sizeOf } from '../events'
import { parseKey, type InterviewStatus, type Result, type useStore } from '../store'
import { ChartCard, ColumnChart, MeterList, RankedBars, RouteLine, SegmentedBar, type Part, type Station } from './charts'
import { EventSelect } from './EventSelect'
import type { AdminPage, GoOpts } from './insights'
import { INTERVIEW_LABEL, RESULT_LABEL, firstBusyDay } from './labels'

type Props = {
  store: ReturnType<typeof useStore>
  eventId: string
  onEvent: (id: string) => void
  /** every number on this page opens the list behind it */
  onGo: (page: AdminPage, opts?: GoOpts) => void
}

// status colours; always shown with a text label. Green is deep enough to read as a mark (>= 3:1 on white).
const GOOD = '#3e9a31'
const CRITICAL = '#c93c30'
const NEUTRAL = '#b9c4bc'

const UPCOMING_DAYS = 10 // weekdays shown in the load chart
const TOP_UNIVERSITIES = 5

export function DashboardPage({ store, eventId, onEvent, onGo }: Props) {
  const d = useMemo(() => {
    const all = eventId === 'all'
    const bookings = all ? store.bookings : store.bookings.filter((b) => b.eventId === eventId)
    const booked = new Set(bookings.map((b) => b.email.toLowerCase()))
    // with an event picked, "candidates" are the people who booked it
    const people = all ? store.accounts : store.accounts.filter((a) => booked.has(a.email.toLowerCase()))
    const events = all ? store.events : store.events.filter((e) => e.id === eventId)

    const weekAgo = addDays(today(), -7).getTime()
    const fresh = people.filter((a) => (a.createdAt ?? 0) >= weekAgo).length

    const status = { waiting: 0, done: 0, noshow: 0 }
    bookings.forEach((b) => status[b.status]++)
    const result = { pending: 0, pass: 0, fail: 0 }
    people.forEach((a) => result[a.result ?? 'pending']++)

    // interview load: today and the next weekdays
    const days: Date[] = []
    for (let x = today(); days.length < UPCOMING_DAYS; x = addDays(x, 1)) if (x.getDay() !== 0 && x.getDay() !== 6) days.push(x)
    const load = days.map((day) => {
      const key = dateKey(day)
      return {
        key,
        label: String(day.getDate()),
        sub: WEEKDAYS_MIN_TH[day.getDay()],
        value: bookings.filter((b) => b.date === key).length,
        tip: formatLong(day),
        today: key === dateKey(today()),
      }
    })

    const seats = events
      .map((e) => ({
        key: e.id,
        name: e.name,
        tag: e.active ? undefined : 'ปิดอยู่',
        value: store.bookings.filter((b) => b.eventId === e.id).length,
        of: sizeOf(e).seats,
        active: e.active,
      }))
      .sort((a, b) => Number(b.active) - Number(a.active) || b.value - a.value)

    // universities, largest first; the tail folds into "others"
    const uni = new Map<string, number>()
    people.forEach((a) => {
      const name = a.university.trim() || 'ไม่ระบุ'
      uni.set(name, (uni.get(name) ?? 0) + 1)
    })
    const ranked = [...uni.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'th'))
    const top = ranked.slice(0, TOP_UNIVERSITIES).map(([name, value]) => ({ key: name, name, value }))
    const rest = ranked.slice(TOP_UNIVERSITIES).reduce((n, [, v]) => n + v, 0)
    if (rest > 0) top.push({ key: '__other', name: `อื่น ๆ (${ranked.length - TOP_UNIVERSITIES} แห่ง)`, value: rest })

    return { all, bookings, people, events, fresh, status, result, load, seats, top, seatTotal: seats.reduce((n, s) => n + s.of, 0) }
  }, [store, eventId])

  const statusParts: Part[] = [
    { key: 'done', name: INTERVIEW_LABEL.done, value: d.status.done, color: GOOD, ink: 'dark' },
    { key: 'waiting', name: INTERVIEW_LABEL.waiting, value: d.status.waiting, color: NEUTRAL, ink: 'dark' },
    { key: 'noshow', name: INTERVIEW_LABEL.noshow, value: d.status.noshow, color: CRITICAL, ink: 'light' },
  ]
  const resultParts: Part[] = [
    { key: 'pending', name: RESULT_LABEL.pending, value: d.result.pending, color: NEUTRAL, ink: 'dark' },
    { key: 'pass', name: RESULT_LABEL.pass, value: d.result.pass, color: GOOD, ink: 'dark' },
    { key: 'fail', name: RESULT_LABEL.fail, value: d.result.fail, color: CRITICAL, ink: 'light' },
  ]

  const decided = d.result.pass + d.result.fail
  const loadTotal = d.load.reduce((n, c) => n + c.value, 0)

  // ---- drill-down: each mark opens the page (and day / filter) that holds the people behind it ----
  /** the day that best shows people in this interview status: the next one for "waiting", the latest for the rest */
  const dayOf = (status: InterviewStatus) => {
    const days = d.bookings
      .filter((b) => b.status === status)
      .map((b) => parseKey(b.date))
      .sort((a, b) => a.getTime() - b.getTime())
    if (days.length === 0) return firstBusyDay(d.bookings.map((b) => b.date))
    if (status === 'waiting') return days.find((x) => x.getTime() >= today().getTime()) ?? days[0]
    return days[days.length - 1]
  }

  const pickStation = (key: string) => {
    if (key === 'people') onGo('candidates')
    else if (key === 'booked') onGo('queue', { day: firstBusyDay(d.bookings.map((b) => b.date)) })
    else if (key === 'done') onGo('queue', { day: dayOf('done'), preset: { status: 'done' } })
    else onGo('candidates', { preset: { result: 'pass' } })
  }
  const pickStatus = (key: string) => onGo('queue', { day: dayOf(key as InterviewStatus), preset: { status: key as InterviewStatus } })
  const pickResult = (key: string) => onGo('candidates', { preset: { result: key as Result } })

  // the applicant route: each station is one step of the process
  const route: Station[] = [
    {
      key: 'people',
      label: d.all ? 'ผู้สมัครทั้งหมด' : 'ผู้สมัครในอีเวนต์นี้',
      value: d.people.length,
      note: d.fresh > 0 ? `ใหม่ ${d.fresh} คนใน 7 วันล่าสุด` : 'ไม่มีผู้สมัครใหม่ใน 7 วันล่าสุด',
    },
    {
      key: 'booked',
      label: 'จองคิวแล้ว',
      value: d.bookings.length,
      leg: 'ของผู้สมัคร',
      note: d.all ? `ที่นั่งทั้งหมด ${d.seatTotal}` : `จาก ${d.seatTotal} ที่นั่ง`,
    },
    {
      key: 'done',
      label: 'สัมภาษณ์แล้ว',
      value: d.status.done,
      leg: 'ของคิวที่จอง',
      note: `รอ ${d.status.waiting} · ไม่เข้าร่วม ${d.status.noshow}`,
    },
    {
      key: 'pass',
      label: 'ผ่านการพิจารณา',
      value: d.result.pass,
      leg: 'ของที่สัมภาษณ์',
      note: `พิจารณาแล้ว ${decided} · รอพิจารณา ${d.result.pending}`,
    },
  ]

  return (
    <section className="adm-page">
      <header className="adm-head">
        <div>
          <h1>แดชบอร์ด</h1>
          <p className="adm-sub">ภาพรวมการรับสมัครฝึกงาน กดที่สถานี แท่งกราฟ หรือแถบ เพื่อไปดูรายชื่อที่อยู่เบื้องหลังตัวเลข</p>
        </div>
        {/* one filter, scoping everything below */}
        <EventSelect events={store.events} value={eventId} onChange={onEvent} />
      </header>

      <div className="viz-route">
        <RouteLine stations={route} onPick={pickStation} />
      </div>

      <div className="viz-grid">
        <ChartCard
          className="wide"
          title="คิวสัมภาษณ์ในอีก 2 สัปดาห์"
          sub={`วันนี้และวันทำการถัดไป ${UPCOMING_DAYS - 1} วัน · รวม ${loadTotal} คิว · กดแท่งเพื่อดูคิวของวันนั้น`}
          table={{ head: ['วัน', 'จำนวนคิว'], rows: d.load.map((c) => [c.tip, c.value]) }}
        >
          <ColumnChart data={d.load} unit="คิว" height={250} onPick={(key) => onGo('queue', { day: parseKey(key) })} />
        </ChartCard>

        <div className="viz-stack">
          <ChartCard
            title="สถานะการสัมภาษณ์"
            sub={`จาก ${d.bookings.length} คิวที่จอง`}
            table={{ head: ['สถานะ', 'จำนวน'], rows: statusParts.map((p) => [p.name, p.value]) }}
          >
            <SegmentedBar parts={statusParts} unit="คิว" onPick={pickStatus} />
          </ChartCard>

          <ChartCard
            title="ผลพิจารณา"
            sub={`จาก ${d.people.length} คน`}
            table={{ head: ['ผล', 'จำนวน'], rows: resultParts.map((p) => [p.name, p.value]) }}
          >
            <SegmentedBar parts={resultParts} unit="คน" onPick={pickResult} />
          </ChartCard>
        </div>

        <ChartCard
          className="half"
          title="ที่นั่งที่ถูกจองในแต่ละอีเวนต์"
          sub="คิวที่จอง เทียบกับที่นั่งทั้งหมดที่ระบบสร้างจากตารางของอีเวนต์"
          table={{ head: ['อีเวนต์', 'จองแล้ว', 'ที่นั่งทั้งหมด'], rows: d.seats.map((s) => [s.name + (s.tag ? ` (${s.tag})` : ''), s.value, s.of]) }}
        >
          <MeterList rows={d.seats} unit="ที่นั่ง" onPick={(id) => onGo('candidates', { event: id })} />
        </ChartCard>

        <ChartCard
          className="half"
          title="มหาวิทยาลัยของผู้สมัคร"
          sub={`${TOP_UNIVERSITIES} อันดับแรก`}
          table={{ head: ['มหาวิทยาลัย', 'จำนวนผู้สมัคร'], rows: d.top.map((r) => [r.name, r.value]) }}
        >
          <RankedBars rows={d.top} unit="คน" onPick={(name) => onGo('candidates', { preset: { q: name } })} />
        </ChartCard>
      </div>
    </section>
  )
}
