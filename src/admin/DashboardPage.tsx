import { useMemo } from 'react'
import { addDays, dateKey, formatLong, WEEKDAYS_MIN_TH, today } from '../data'
import { sizeOf } from '../events'
import { byRegion } from '../regions'
import { parseKey, type InterviewStatus, type Result, type useStore } from '../store'
import { ChartCard, ColumnChart, RankedBars, RouteLine, SegmentedBar, type Part, type Station } from './charts'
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

    // where each person is: the event they booked, or else the region on HR's sheet, which their booking is held to
    const booking = new Map(bookings.map((b) => [b.email.toLowerCase(), store.events.find((e) => e.id === b.eventId)?.name]))
    const applied = new Map(store.applications.map((a) => [a.email.toLowerCase(), a.positionType]))
    const sheet = new Map(people.map((a) => [a.email.toLowerCase(), a.sheet?.region]))
    const regions = byRegion(
      people.map((a) => a.email.toLowerCase()),
      events.map((e) => e.name),
      (email) => booking.get(email) || sheet.get(email) || applied.get(email),
    )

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

    return { all, bookings, people, events, status, result, load, regions, top, seatTotal: events.reduce((n, e) => n + sizeOf(e).seats, 0) }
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
    if (key === 'people') onGo('candidates', { event: 'all' })
    else if (key === 'booked') onGo('queue', { day: firstBusyDay(d.bookings.map((b) => b.date)) })
    else if (key === 'done') onGo('queue', { day: dayOf('done'), preset: { status: 'done' } })
    else onGo('candidates', { preset: { result: 'pass' } })
  }
  const pickStatus = (key: string) => onGo('queue', { day: dayOf(key as InterviewStatus), preset: { status: key as InterviewStatus } })
  const pickResult = (key: string) => onGo('candidates', { preset: { result: key as Result } })

  /** the candidates page, showing exactly the people counted in that bar */
  const pickRegion = (name: string) => {
    const emails = d.regions.find((r) => r.name === name)?.emails ?? []
    if (emails.length) onGo('candidates', { spot: { text: `ผู้สมัคร${name === 'ยังไม่เลือกภาค' ? 'ที่ยังไม่เลือกภาค' : name} ${emails.length} คน`, emails } })
  }

  // the applicant route: each station is one step of the process
  const route: Station[] = [
    {
      key: 'people',
      // everyone, whichever event is picked: nobody has a region until they book, so a per-event count would only repeat "booked"
      label: 'ผู้สมัครทั้งหมด',
      value: store.accounts.length,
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
          table={{ head: ['วัน', 'จำนวนคิว'], rows: d.load.map((c) => [c.tip, c.value]) }}
        >
          <ColumnChart data={d.load} unit="คิว" height={250} onPick={(key) => onGo('queue', { day: parseKey(key) })} />
        </ChartCard>

        <div className="viz-stack">
          <ChartCard
            title="สถานะการสัมภาษณ์"
            table={{ head: ['สถานะ', 'จำนวน'], rows: statusParts.map((p) => [p.name, p.value]) }}
          >
            <SegmentedBar parts={statusParts} unit="คิว" onPick={pickStatus} />
          </ChartCard>

          <ChartCard
            title="ผลพิจารณา"
            table={{ head: ['ผล', 'จำนวน'], rows: resultParts.map((p) => [p.name, p.value]) }}
          >
            <SegmentedBar parts={resultParts} unit="คน" onPick={pickResult} />
          </ChartCard>
        </div>

        <ChartCard
          className="half"
          title="ผู้สมัครแต่ละภูมิภาค"
          table={{ head: ['ภูมิภาค', 'จำนวนผู้สมัคร'], rows: d.regions.map((r) => [r.name, r.emails.length]) }}
        >
          <RankedBars rows={d.regions.map((r) => ({ key: r.name, name: r.name, value: r.emails.length }))} unit="คน" onPick={pickRegion} />
        </ChartCard>

        <ChartCard
          className="half"
          title="มหาวิทยาลัยของผู้สมัคร"
          table={{ head: ['มหาวิทยาลัย', 'จำนวนผู้สมัคร'], rows: d.top.map((r) => [r.name, r.value]) }}
        >
          <RankedBars rows={d.top} unit="คน" onPick={(name) => onGo('candidates', { preset: { q: name } })} />
        </ChartCard>
      </div>
    </section>
  )
}
