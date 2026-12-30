import { useEffect, useMemo, useState } from 'react'
import type { Spot } from './insights'
import { formatShort } from '../data'
import { placeLabel } from '../events'
import { inPlace, type PlaceFilter as Place } from '../regions'
import { contactEmail, realEmail } from '../application'
import { parseKey, useStore, type Result, type Role } from '../store'
import { INTERVIEW_LABEL, REGIONS, RESULTS, RESULT_LABEL, formatPhone, initial } from './labels'
import { PlaceFilter } from './PlaceFilter'
import { filterLabel, placeChoices, placesOf } from './places'
import { IcDownload, IcSearch } from './icons'
import { candidatesCsv, download } from './exportCsv'

type Props = {
  store: ReturnType<typeof useStore>
  role: Role
  place: Place
  onPlace: (v: Place) => void
  onOpen: (email: string) => void
  /** open already filtered (from the dashboard) */
  initialFilter?: Result
  initialQuery?: string
  /** the people the helper pointed at: the list narrows to just them */
  spot?: Spot | null
  toast: (t: string) => void
}

type Filter = 'all' | Result

export function CandidatesPage({ store, role, place, onPlace, onOpen, initialFilter, initialQuery, spot = null, toast }: Props) {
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
  const places = useMemo(() => placesOf(store), [store])
  const people = useMemo(() => [...places.values()], [places])
  const choices = useMemo(() => placeChoices(store, role === 'admin' ? REGIONS : null, place), [store, role, place])
  const hereAll = rows.filter((r) => inPlace(place, places.get(r.a.email.toLowerCase())!))
  // with a note being pointed at, only the people it is about
  const here = spot?.emails ? hereAll.filter((r) => spot.emails?.includes(r.a.email.toLowerCase())) : hereAll

  const needle = q.trim().toLowerCase()
  const shown = here.filter(
    (r) =>
      (filter === 'all' || r.result === filter) &&
      (!needle || [r.a.name, r.mail, r.a.university, r.a.major].some((v) => v.toLowerCase().includes(needle))),
  )
  // exports exactly the rows on screen, so the filters above decide what goes in the file
  const exportShown = () => {
    const stamp = new Date().toISOString().slice(0, 10)
    download(`ผู้สมัคร-${filterLabel(place).replace(/\s*[/·]\s*/g, '-') || 'ทั้งหมด'}-${stamp}.csv`, candidatesCsv(shown, store.events, store.applications))
    toast(`ดาวน์โหลดข้อมูลผู้สมัคร ${shown.length} คนแล้ว`)
  }
  const count = (f: Filter) => (f === 'all' ? here.length : here.filter((r) => r.result === f).length)

  return (
    <section className="adm-page">
      <header className="adm-head">
        <div>
          <h1>ผู้สมัคร</h1>
        </div>
        <div className="adm-head-side">
          {/* the same spot as on the dashboard, and the same choice: it follows from page to page */}
          <PlaceFilter people={people} {...choices} value={place} onChange={onPlace} />
          <button className="adm-btn" onClick={exportShown} disabled={shown.length === 0}>
            <IcDownload width={18} height={18} />
            Export ข้อมูล ({shown.length})
          </button>
        </div>
      </header>

      <div className="adm-tools">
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
                      </>
                    ) : (
                      <span className="adm-dim">ยังไม่จองคิว</span>
                    )}
                    <small className="adm-block at">{placeLabel(b && store.events.find((e) => e.id === b.eventId), a.sheet)}</small>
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
