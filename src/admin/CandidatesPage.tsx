import { useEffect, useMemo, useState } from 'react'
import type { Spot } from './insights'
import { formatShort } from '../data'
import { eventLabel } from '../events'
import { contactEmail, realEmail } from '../application'
import { parseKey, useStore, type Result } from '../store'
import { INTERVIEW_LABEL, RESULTS, RESULT_LABEL, formatPhone, initial } from './labels'
import { EventSelect } from './EventSelect'
import { IcDownload, IcSearch } from './icons'
import { candidatesCsv, download } from './exportCsv'

type Props = {
  store: ReturnType<typeof useStore>
  eventId: string
  onEvent: (id: string) => void
  onOpen: (email: string) => void
  /** open already filtered (from the dashboard) */
  initialFilter?: Result
  initialQuery?: string
  /** the people the helper pointed at: the list narrows to just them */
  spot?: Spot | null
  toast: (t: string) => void
}

type Filter = 'all' | Result

export function CandidatesPage({ store, eventId, onEvent, onOpen, initialFilter, initialQuery, spot = null, toast }: Props) {
  const [q, setQ] = useState(initialQuery ?? '')
  const [filter, setFilter] = useState<Filter>(initialFilter ?? 'all')

  // sent here again while already on this page: start clean
  useEffect(() => {
    if (!spot) return
    setQ('')
    setFilter('all')
  }, [spot])

  const rows = useMemo(() => {
    const bookings = new Map(store.bookings.map((b) => [b.email.toLowerCase(), b]))
    const mails = new Map(store.applications.map((x) => [x.email.toLowerCase(), contactEmail(x)]))
    return store.accounts
      .map((a) => ({ a, b: bookings.get(a.email.toLowerCase()), result: a.result ?? 'pending', mail: mails.get(a.email.toLowerCase()) ?? realEmail(a.email) }))
      .sort((x, y) => {
        // booked first, by interview time; not yet booked last, newest sign-up first
        if (x.b && y.b) return parseKey(x.b.date).getTime() - parseKey(y.b.date).getTime() || x.b.time.localeCompare(y.b.time)
        if (x.b || y.b) return x.b ? -1 : 1
        return (y.a.createdAt ?? 0) - (x.a.createdAt ?? 0)
      })
  }, [store])
  // with an event picked, only the people who booked it
  const inEventAll = eventId === 'all' ? rows : rows.filter((r) => r.b?.eventId === eventId)
  // with a note being pointed at, only the people it is about
  const inEvent = spot?.emails ? inEventAll.filter((r) => spot.emails?.includes(r.a.email.toLowerCase())) : inEventAll
  const eventName = (id: string) => store.events.find((e) => e.id === id)?.name

  const needle = q.trim().toLowerCase()
  const shown = inEvent.filter(
    (r) =>
      (filter === 'all' || r.result === filter) &&
      (!needle || [r.a.name, r.mail, r.a.university, r.a.major].some((v) => v.toLowerCase().includes(needle))),
  )
  // exports exactly the rows on screen, so the filters above decide what goes in the file
  const exportShown = () => {
    const ev = store.events.find((e) => e.id === eventId)
    const stamp = new Date().toISOString().slice(0, 10)
    download(`ผู้สมัคร-${ev ? eventLabel(ev).replace(/\s*\/\s*/g, '-') : 'ทั้งหมด'}-${stamp}.csv`, candidatesCsv(shown, store.events, store.applications))
    toast(`ดาวน์โหลดข้อมูลผู้สมัคร ${shown.length} คนแล้ว`)
  }
  const count = (f: Filter) => (f === 'all' ? inEvent.length : inEvent.filter((r) => r.result === f).length)

  return (
    <section className="adm-page">
      <header className="adm-head">
        <div>
          <h1>ผู้สมัคร</h1>
        </div>
        <button className="adm-btn" onClick={exportShown} disabled={shown.length === 0}>
          <IcDownload width={18} height={18} />
          Export ข้อมูล ({shown.length})
        </button>
      </header>

      <div className="adm-tools">
        <EventSelect events={store.events} value={eventId} onChange={onEvent} />
        <label className="adm-searchbox wide">
          <IcSearch width={18} height={18} />
          <input
            className="adm-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ชื่อ อีเมล มหาวิทยาลัย สาขา"
            aria-label="ค้นหาผู้สมัคร"
          />
        </label>
        <div className="adm-chips" role="radiogroup" aria-label="กรองผลพิจารณา">
          {(['all', ...RESULTS] as Filter[]).map((f) => (
            <button
              key={f}
              role="radio"
              aria-checked={filter === f}
              className={`adm-chip ${filter === f ? 'on' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f === 'all' ? 'ทั้งหมด' : RESULT_LABEL[f]} <small>{count(f)}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="adm-panel">
        {shown.length === 0 ? (
          <div className="adm-empty">
            <strong>ไม่พบผู้สมัคร</strong>
          </div>
        ) : (
          <table className="adm-table adm-cands">
            <thead>
              <tr>
                <th>ผู้สมัคร</th>
                <th>มหาวิทยาลัย · สาขา</th>
                <th>เบอร์โทร</th>
                <th>วันสัมภาษณ์</th>
                <th>ผลพิจารณา</th>
              </tr>
            </thead>
            <tbody>
              {shown.map(({ a, b, result, mail }) => (
                <tr key={a.email} onClick={() => onOpen(a.email)}>
                  <td>
                    <button className="adm-cell-btn" onClick={() => onOpen(a.email)}>
                      <span className="adm-ava" aria-hidden>
                        {initial(a.name)}
                      </span>
                      <span className="adm-cell-text">
                        <strong>{a.name}</strong>
                        <small>{mail || formatPhone(a.phone)}</small>
                      </span>
                    </button>
                  </td>
                  <td>
                    {a.university || <span className="adm-dim">—</span>}
                    {a.major && <small className="adm-block">{a.major}</small>}
                  </td>
                  <td className="adm-mono">{a.phone ? formatPhone(a.phone) : <span className="adm-dim">—</span>}</td>
                  <td>
                    {b ? (
                      <>
                        {formatShort(parseKey(b.date))} · {b.time} น.
                        <small className={`adm-block st-text-${b.status}`}>{INTERVIEW_LABEL[b.status]}</small>
                        <small className="adm-block">{eventName(b.eventId)}</small>
                      </>
                    ) : (
                      <span className="adm-dim">ยังไม่จองคิว</span>
                    )}
                  </td>
                  <td>
                    <span className={`adm-badge r-${result}`}>{RESULT_LABEL[result]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}
