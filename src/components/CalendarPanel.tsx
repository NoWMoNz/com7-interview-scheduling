import { useState } from 'react'
import { MONTHS_SHORT_TH, MONTHS_TH, WEEKDAYS_MIN_TH } from '../data'
import { Chevron } from './icons'

type Props = {
  /** yyyy-mm-dd, or '' */
  value: string
  /** yyyy-mm-dd bounds, inclusive */
  min?: string
  max?: string
  /** the year the calendar opens on when nothing is picked (e.g. a birth year) */
  startYear?: number
  onPick: (iso: string) => void
  /** given = the "ล้างค่า" button shows while a value is set */
  onClear?: () => void
}

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`
const parse = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  return m ? { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) } : null
}

type Mode = 'days' | 'months' | 'years'

const prevMonth = (v: { y: number; m: number }): [number, number] => (v.m === 0 ? [v.y - 1, 11] : [v.y, v.m - 1])
const nextMonth = (v: { y: number; m: number }): [number, number] => (v.m === 11 ? [v.y + 1, 0] : [v.y, v.m + 1])

/**
 * the inside of our calendar popup: month header, day grid (with month and year pickers), today / clear.
 * Both the candidate form (dark) and the HR pages (light) draw it; the wrapper decides the colours.
 */
export function CalendarPanel({ value, min, max, startYear, onPick, onClear }: Props) {
  const [now] = useState(() => new Date())
  const todayIso = iso(now.getFullYear(), now.getMonth(), now.getDate())
  const picked = parse(value)
  const lo = parse(min ?? '')
  const hi = parse(max ?? '')
  const firstYear = lo ? lo.y : now.getFullYear() - 100
  const lastYear = hi ? hi.y : now.getFullYear() + 10

  const [mode, setMode] = useState<Mode>('days')
  const [view, setView] = useState(() => {
    const base = picked ?? { y: Math.min(Math.max(startYear ?? now.getFullYear(), firstYear), lastYear), m: startYear ? 0 : now.getMonth() }
    return { y: base.y, m: base.m }
  })
  const [page, setPage] = useState(0) // first year shown in the years grid

  const monthOk = (y: number, m: number) =>
    (!lo || y > lo.y || (y === lo.y && m >= lo.m)) && (!hi || y < hi.y || (y === hi.y && m <= hi.m))
  const dayOk = (y: number, m: number, d: number) => {
    const s = iso(y, m, d)
    return (!min || s >= min) && (!max || s <= max)
  }

  const step = (n: number) => {
    const t = view.y * 12 + view.m + n
    setView({ y: Math.floor(t / 12), m: t % 12 })
  }

  const first = new Date(view.y, view.m, 1).getDay()
  const count = new Date(view.y, view.m + 1, 0).getDate()
  const cells = [...Array(first).fill(0), ...Array.from({ length: count }, (_, i) => i + 1)]

  const years = Array.from({ length: 12 }, (_, i) => page + i)

  return (
    <>
      <div className="dp-head">
        <button
          type="button"
          className="icon-btn sm"
          aria-label={mode === 'years' ? 'ช่วงปีก่อนหน้า' : mode === 'months' ? 'ปีก่อนหน้า' : 'เดือนก่อนหน้า'}
          disabled={mode === 'years' ? page <= firstYear : mode === 'months' ? view.y <= firstYear : !monthOk(...prevMonth(view))}
          onClick={() => (mode === 'years' ? setPage(page - 12) : mode === 'months' ? setView({ ...view, y: view.y - 1 }) : step(-1))}
        >
          <Chevron dir="left" />
        </button>
        <button
          type="button"
          className="dp-title"
          onClick={() => {
            if (mode === 'days') {
              setPage(Math.max(firstYear, view.y - 5))
              setMode('years')
            } else setMode('days')
          }}
        >
          {mode === 'years' ? `${page + 543} – ${page + 11 + 543}` : mode === 'months' ? `${view.y + 543}` : `${MONTHS_TH[view.m]} ${view.y + 543}`}
        </button>
        <button
          type="button"
          className="icon-btn sm"
          aria-label={mode === 'years' ? 'ช่วงปีถัดไป' : mode === 'months' ? 'ปีถัดไป' : 'เดือนถัดไป'}
          disabled={mode === 'years' ? page + 12 > lastYear : mode === 'months' ? view.y >= lastYear : !monthOk(...nextMonth(view))}
          onClick={() => (mode === 'years' ? setPage(page + 12) : mode === 'months' ? setView({ ...view, y: view.y + 1 }) : step(1))}
        >
          <Chevron />
        </button>
      </div>

      {mode === 'days' && (
        <>
          <div className="cal-week">
            {WEEKDAYS_MIN_TH.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="cal-grid dp-grid">
            {cells.map((d, i) => {
              if (!d) return <span key={`e${i}`} />
              const s = iso(view.y, view.m, d)
              const ok = dayOk(view.y, view.m, d)
              const on = s === value
              return (
                <button
                  key={s}
                  type="button"
                  className={`day ${ok ? 'open' : 'closed'} ${on ? 'picked' : ''} ${s === todayIso ? 'today' : ''}`}
                  disabled={!ok}
                  aria-pressed={on}
                  aria-label={`${d} ${MONTHS_TH[view.m]} ${view.y + 543}`}
                  onClick={() => onPick(s)}
                >
                  {on && <span className="day-bg" />}
                  <span className="day-n">{d}</span>
                </button>
              )
            })}
          </div>
        </>
      )}

      {mode === 'months' && (
        <div className="dp-pick">
          {MONTHS_SHORT_TH.map((name, m) => (
            <button
              key={name}
              type="button"
              className={`dp-cell ${picked && picked.y === view.y && picked.m === m ? 'on' : ''}`}
              disabled={!monthOk(view.y, m)}
              onClick={() => {
                setView({ ...view, m })
                setMode('days')
              }}
            >
              {name}
            </button>
          ))}
        </div>
      )}

      {mode === 'years' && (
        <div className="dp-pick">
          {years.map((y) => (
            <button
              key={y}
              type="button"
              className={`dp-cell ${picked && picked.y === y ? 'on' : ''}`}
              disabled={y < firstYear || y > lastYear}
              onClick={() => {
                // keep the month if that year allows it, else the nearest month that does
                let m = view.m
                while (m < 11 && !monthOk(y, m)) m++
                while (m > 0 && !monthOk(y, m)) m--
                setView({ y, m })
                setMode('months')
              }}
            >
              {y + 543}
            </button>
          ))}
        </div>
      )}

      <div className="dp-foot">
        <button type="button" className="link-btn" disabled={!dayOk(now.getFullYear(), now.getMonth(), now.getDate())} onClick={() => onPick(todayIso)}>
          วันนี้
        </button>
        {value && onClear && (
          <button type="button" className="link-btn" onClick={onClear}>
            ล้างค่า
          </button>
        )}
      </div>
    </>
  )
}
