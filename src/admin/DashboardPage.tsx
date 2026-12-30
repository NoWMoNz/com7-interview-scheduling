import { useMemo } from 'react'
import { addDays, dateKey, formatLong, WEEKDAYS_MIN_TH, today } from '../data'
import { sizeOf } from '../events'
import { byRegion, inPlace, type PlaceFilter as Place } from '../regions'
import { BUS } from '../../supabase/functions/_shared/bu'
import { parseKey, type InterviewStatus, type Result, type useStore } from '../store'
import { ChartCard, ColumnChart, RankedBars, RouteLine, SegmentedBar, type Part, type Station } from './charts'
import { PlaceFilter } from './PlaceFilter'
import { filterLabel, placeChoices, placesOf } from './places'
import type { AdminPage, GoOpts } from './insights'
import { INTERVIEW_LABEL, REGIONS, RESULT_LABEL, firstBusyDay } from './labels'

type Props = {
  store: ReturnType<typeof useStore>
  /** the region and BU every number on the page is about */
  place: Place
  onPlace: (v: Place) => void
  /** every number on this page opens the list behind it */
  onGo: (page: AdminPage, opts?: GoOpts) => void
}

// status colours; always shown with a text label. Green is deep enough to read as a mark (>= 3:1 on white).
const GOOD = '#3e9a31'
const CRITICAL = '#c93c30'
const NEUTRAL = '#b9c4bc'

const UPCOMING_DAYS = 10 // weekdays shown in the load chart
const TOP_UNIVERSITIES = 5

const NO_REGION = 'ยังไม่เลือกภาค'
const NO_BU = 'ยังไม่เลือก BU'

export function DashboardPage({ store, place, onPlace, onGo }: Props) {
  const places = useMemo(() => placesOf(store), [store])
  const everyone = useMemo(() => [...places.values()], [places])
  const choices = useMemo(() => placeChoices(store, REGIONS, place), [store, place])

  const d = useMemo(() => {
    const at = (email: string) => places.get(email)!
    // people who have not booked count too, under the region and BU on HR's sheet
    const people = store.accounts.filter((a) => inPlace(place, at(a.email.toLowerCase())))
    const events = store.events.filter((e) => inPlace(place, e))
    const here = new Set(events.map((e) => e.id))
    const bookings = store.bookings.filter((b) => here.has(b.eventId))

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

    const emails = people.map((a) => a.email.toLowerCase())
    const regions = byRegion(
      emails,
      events.map((e) => e.name),
      (email) => at(email).name,
    )
    // inside one region a bar per region would be a single bar: show its BUs instead
    const bus = BUS.filter((b) => !place.bu || b.id === place.bu).map((b) => ({ name: b.label, emails: emails.filter((e) => at(e).bu === b.id) }))
    const noBu = emails.filter((e) => !at(e).bu)
    if (noBu.length) bus.push({ name: NO_BU, emails: noBu })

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

    return { bookings, people, events, status, result, load, split: place.region ? bus : regions, top, seatTotal: events.reduce((n, e) => n + sizeOf(e).seats, 0) }
  }, [store, place, places])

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

  // the queue is filtered by event: one event under the filter opens as that event, several are pointed at row by row
  const goQueue = (day: Date, status?: InterviewStatus) => {
    if (!filterLabel(place) || d.bookings.length === 0) return onGo('queue', { day, event: 'all', preset: { status } })
    if (d.events.length === 1) return onGo('queue', { day, event: d.events[0].id, preset: { status } })
    const emails = d.bookings.filter((b) => !status || b.status === status).map((b) => b.email.toLowerCase())
    onGo('queue', { day, preset: { status }, spot: { text: `คิวของ ${filterLabel(place)}`, emails, status } })
  }

  const pickStation = (key: string) => {
    if (key === 'people') onGo('candidates')
    else if (key === 'booked') goQueue(firstBusyDay(d.bookings.map((b) => b.date)))
    else if (key === 'done') goQueue(dayOf('done'), 'done')
    else onGo('candidates', { preset: { result: 'pass' } })
  }
  const pickStatus = (key: string) => goQueue(dayOf(key as InterviewStatus), key as InterviewStatus)
  const pickResult = (key: string) => onGo('candidates', { preset: { result: key as Result } })

  /** the candidates page, showing exactly the people counted in that bar */
  const pickSplit = (name: string) => {
    const emails = d.split.find((r) => r.name === name)?.emails ?? []
    if (!emails.length) return
    // nobody can filter for "not chosen yet", so those people are listed by name
    if (name === NO_REGION || name === NO_BU) return onGo('candidates', { place, spot: { text: `ผู้สมัครที่${name} ${emails.length} คน`, emails } })
    onGo('candidates', { place: place.region ? { ...place, bu: BUS.find((b) => b.label === name)?.id ?? '' } : { ...place, region: name } })
  }

  // the applicant route: each station is one step of the process
  const route: Station[] = [
    {
      key: 'people',
      label: 'ผู้สมัครทั้งหมด',
      value: d.people.length,
    },
    {
      key: 'booked',
      label: 'จองคิวแล้ว',
      value: d.bookings.length,
      leg: 'ของผู้สมัคร',
      note: `ที่นั่งทั้งหมด ${d.seatTotal}`,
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
        <PlaceFilter people={everyone} {...choices} value={place} onChange={onPlace} />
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
          title={place.region ? `ผู้สมัครแต่ละ BU · ${place.region}` : 'ผู้สมัครแต่ละภูมิภาค'}
          table={{ head: [place.region ? 'BU' : 'ภูมิภาค', 'จำนวนผู้สมัคร'], rows: d.split.map((r) => [r.name, r.emails.length]) }}
        >
          <RankedBars rows={d.split.map((r) => ({ key: r.name, name: r.name, value: r.emails.length }))} unit="คน" onPick={pickSplit} />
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
