import { useMemo, useState } from 'react'
import { Chevron } from '../components/icons'
import { MONTHS_TH, WEEKDAYS_MIN_TH, dateKey, formatLong, sameDay, today } from '../data'

/** how many interviews a day holds, and how many are still waiting */
export type DayCount = { total: number; waiting: number }

/** per-day counts for the calendar, for one event or all of them */
export function useDayCounts(bookings: { date: string; eventId: string; status: string }[], eventId: string) {
  return useMemo(() => {
    const m = new Map<string, DayCount>()
    for (const b of bookings) {
      if (eventId !== 'all' && b.eventId !== eventId) continue
      const c = m.get(b.date) ?? { total: 0, waiting: 0 }
      c.total++
      if (b.status === 'waiting') c.waiting++
      m.set(b.date, c)
    }
    return m
  }, [bookings, eventId])
}

type Props = {
  day: Date
  onDay: (d: Date) => void
  counts: Map<string, DayCount>
}

/**
 * the whole month at a glance: each day shows how many interviews it holds,
 * a click opens that day. Sits beside the queue instead of a previous / next arrow.
 */
export function DayCalendar({ day, onDay, counts }: Props) {
  const [view, setView] = useState({ y: day.getFullYear(), m: day.getMonth() })
  // the day moved somewhere else (dashboard link, first busy day): follow it
  const [seen, setSeen] = useState(day)
  if (!sameDay(seen, day)) {
    setSeen(day)
    setView({ y: day.getFullYear(), m: day.getMonth() })
  }

  const now = today()
  const step = (n: number) => {
    const t = view.y * 12 + view.m + n
    setView({ y: Math.floor(t / 12), m: t % 12 })
  }

  const lead = new Date(view.y, view.m, 1).getDay()
  const length = new Date(view.y, view.m + 1, 0).getDate()
  // always six rows, so the panel does not jump when the month changes
  const cells = Array.from({ length: 42 }, (_, i) => (i >= lead && i < lead + length ? i - lead + 1 : 0))

  let monthTotal = 0
  for (let d = 1; d <= length; d++) monthTotal += counts.get(dateKey(new Date(view.y, view.m, d)))?.total ?? 0

  // greener the busier the day. Measured against the busiest day of all, so a colour means the same in every month;
  // never finer than 5, so one lone interview stays pale
  let busiest = 5
  for (const c of counts.values()) busiest = Math.max(busiest, c.total)
  const heat = (n: number) => Math.min(5, Math.ceil((n / busiest) * 5))

  const onToday = view.y === now.getFullYear() && view.m === now.getMonth()

  return (
    <div className="adm-cal" role="group" aria-label="ปฏิทินคิวสัมภาษณ์">
      <div className="adm-cal-head">
        <button type="button" className="adm-icon" onClick={() => step(-1)} aria-label="เดือนก่อนหน้า">
          <Chevron dir="left" width={18} height={18} />
        </button>
        <strong aria-live="polite">
          {MONTHS_TH[view.m]} {view.y + 543}
        </strong>
        <button type="button" className="adm-icon" onClick={() => step(1)} aria-label="เดือนถัดไป">
          <Chevron width={18} height={18} />
        </button>
      </div>

      <div className="adm-cal-week" aria-hidden>
        {WEEKDAYS_MIN_TH.map((w, i) => (
          <span key={w} className={i === 0 || i === 6 ? 'we' : ''}>
            {w}
          </span>
        ))}
      </div>

      <div className="adm-cal-grid">
        {cells.map((n, i) => {
          if (!n) return <span key={`e${i}`} />
          const d = new Date(view.y, view.m, n)
          const c = counts.get(dateKey(d))
          const on = sameDay(d, day)
          const wd = d.getDay()
          return (
            <button
              key={n}
              type="button"
              className={[
                'adm-cal-day',
                on ? 'on' : '',
                sameDay(d, now) ? 'today' : '',
                wd === 0 || wd === 6 ? 'we' : '',
                c ? `has heat-${heat(c.total)}` : '',
              ].join(' ')}
              aria-pressed={on}
              aria-label={`${n} ${MONTHS_TH[view.m]} ${view.y + 543}${c ? ` มี ${c.total} คิว` : ' ไม่มีคิว'}`}
              onClick={() => onDay(d)}
            >
              <span className="adm-cal-n">{n}</span>
              {c && <i className="adm-cal-count">{c.total}</i>}
            </button>
          )
        })}
      </div>

      <div className="adm-cal-legend" aria-hidden>
        <span>น้อย</span>
        {[1, 2, 3, 4, 5].map((l) => (
          <i key={l} className={`heat-${l}`} />
        ))}
        <span>มาก</span>
      </div>

      <div className="adm-cal-foot">
        <span>{monthTotal > 0 ? `เดือนนี้มี ${monthTotal} คิว` : 'เดือนนี้ยังไม่มีคิว'}</span>
        {(!onToday || !sameDay(day, now)) && (
          <button
            type="button"
            className="adm-today"
            onClick={() => {
              setView({ y: now.getFullYear(), m: now.getMonth() })
              onDay(now)
            }}
          >
            กลับมาวันนี้
          </button>
        )}
      </div>
    </div>
  )
}

/** the chosen day, written out above the list */
export function DayHeading({ day, count }: { day: Date; count?: number }) {
  return (
    <h2 className="adm-daytitle">
      {formatLong(day)}
      {sameDay(day, today()) && <em>วันนี้</em>}
      {count !== undefined && <small>{count > 0 ? `${count} คิว` : 'ไม่มีคิว'}</small>}
    </h2>
  )
}
