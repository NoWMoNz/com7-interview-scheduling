import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Copy, Video } from '../components/icons'
import { realEmail } from '../application'
import { dateKey, interviewDateTime } from '../data'
import { linkFor, noLinkLabel, updateBooking, useStore, type Role, type Account, type InterviewStatus } from '../store'
import { REGIONS, INTERVIEW_LABEL, INTERVIEW_STATUSES, formatPhone } from './labels'
import { DayCalendar, DayHeading, useDayCounts } from './DayCalendar'
import { Dropdown, type DropdownOption } from './Dropdown'
import { PlaceFilter } from './PlaceFilter'
import { bookingsIn, placeChoices } from './places'
import { eventLabel } from '../events'
import type { PlaceFilter as Place } from '../regions'
import { IcSearch } from './icons'
import { useScrollToSpot } from './SpotBar'
import type { Spot } from './insights'

type Props = {
  store: ReturnType<typeof useStore>
  day: Date
  onDay: (d: Date) => void
  role: Role
  place: Place
  onPlace: (v: Place) => void
  onOpen: (email: string) => void
  toast: (t: string) => void
  /** opens already filtered to one status (from the dashboard) */
  initialFilter?: InterviewStatus
  /** rows the helper pointed at: highlighted, and scrolled into view */
  spot?: Spot | null
}

type Filter = 'all' | InterviewStatus

/** same colours as the stations on the queue's track */
const STATUS_TONE: Record<InterviewStatus, DropdownOption['tone']> = {
  waiting: 'idle',
  done: 'ok',
  noshow: 'bad',
}
const STATUS_OPTIONS: DropdownOption[] = INTERVIEW_STATUSES.map((s) => ({
  value: s,
  label: INTERVIEW_LABEL[s],
  tone: STATUS_TONE[s],
}))

function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])
  return now
}

export function QueuePage({ store, day, onDay, role, place, onPlace, onOpen, toast, initialFilter, spot = null }: Props) {
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>(initialFilter ?? 'all')
  const now = useNow()

  // sent here again while already on this page: start from the filter the note needs
  useEffect(() => {
    if (!spot) return
    setQ('')
    setFilter(spot.status ?? 'all')
  }, [spot])
  useScrollToSpot(spot)
  const pointed = new Set(spot?.emails)

  const people = useMemo(() => new Map(store.accounts.map((a) => [a.email.toLowerCase(), a])), [store.accounts])
  const key = dateKey(day)
  const here = useMemo(() => bookingsIn(store, place), [store, place])
  const choices = useMemo(() => placeChoices(store, role === 'admin' ? REGIONS : null, place), [store, role, place])
  const ofDay = useMemo(() => here.bookings.filter((b) => b.date === key).sort((a, b) => a.time.localeCompare(b.time)), [here, key])

  const eventName = (id: string) => {
    const ev = store.events.find((e) => e.id === id)
    return ev ? eventLabel(ev) : 'ไม่พบอีเวนต์'
  }
  const person = (email: string): Account | undefined => people.get(email.toLowerCase())
  const needle = q.trim().toLowerCase()
  const rows = ofDay.filter(
    (b) =>
      (filter === 'all' || b.status === filter) &&
      (!needle || (person(b.email)?.name ?? realEmail(b.email)).toLowerCase().includes(needle)),
  )

  const count = (s: InterviewStatus) => ofDay.filter((b) => b.status === s).length
  const counts = useDayCounts(here.bookings)

  return (
    <section className="adm-page">
      <header className="adm-head">
        <div>
          <h1>ตารางสัมภาษณ์</h1>
        </div>
        <PlaceFilter people={here.places} {...choices} value={place} onChange={onPlace} />
      </header>

      <div className="adm-split">
        <aside className="adm-split-side">
          <DayCalendar day={day} onDay={onDay} counts={counts} />
        </aside>

        <div className="adm-split-main">
          <DayHeading day={day} count={ofDay.length} />

          <div className="adm-board" role="group" aria-label="สรุปคิวของวัน">
            <div className="adm-board-total">
              <strong>{ofDay.length}</strong>
              <span>คิวทั้งหมด</span>
            </div>
            <dl className="adm-board-stats">
              {INTERVIEW_STATUSES.map((s) => (
                <div key={s} className={`st-${s}`}>
                  <dt>{INTERVIEW_LABEL[s]}</dt>
                  <dd>{count(s)}</dd>
                </div>
              ))}
            </dl>
            <div
              className="adm-daybar"
              role="img"
              aria-label={ofDay.length === 0 ? 'ไม่มีคิว' : `สัมภาษณ์แล้ว ${count('done')} จาก ${ofDay.length} คิว`}
            >
              {INTERVIEW_STATUSES.map((s) => (
                <i key={s} className={`st-${s}`} style={{ flexGrow: count(s) }} />
              ))}
            </div>
          </div>

          <div className="adm-tools">
            <label className="adm-searchbox">
              <IcSearch width={18} height={18} />
              <input
                className="adm-search"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="ค้นหาชื่อผู้สมัคร"
                aria-label="ค้นหาชื่อผู้สมัคร"
              />
            </label>
            <div className="adm-chips" role="radiogroup" aria-label="กรองสถานะ">
              {(['all', ...INTERVIEW_STATUSES] as Filter[]).map((f) => (
                <button
                  key={f}
                  role="radio"
                  aria-checked={filter === f}
                  className={`adm-chip ${filter === f ? 'on' : ''}`}
                  onClick={() => setFilter(f)}
                >
                  {f === 'all' ? 'ทั้งหมด' : INTERVIEW_LABEL[f]}
                </button>
              ))}
            </div>
          </div>

          <div className="adm-panel">
            {rows.length === 0 ? (
              <div className="adm-empty">
                <strong>{ofDay.length === 0 ? 'ยังไม่มีคิวสัมภาษณ์ในวันนี้' : 'ไม่พบคิวที่ตรงกับการค้นหา'}</strong>
              </div>
            ) : (
              <ol className="adm-queue" key={key}>
                <AnimatePresence initial={false}>
                  {rows.map((b, i) => {
                    const p = person(b.email)
                    const start = interviewDateTime(day, b.time).getTime()
                    const end = interviewDateTime(day, b.end).getTime()
                    // where the day stands: the track is solid behind "now" and dashed ahead
                    const when = now >= end ? 'past' : now >= start ? 'live' : 'future'
                    const link = linkFor(b)
                    const spotted = pointed.has(b.email.toLowerCase())
                    return (
                      <motion.li
                        key={b.email}
                        layout
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        data-spot={spotted ? '' : undefined}
                        className={`adm-q ${when} st-${b.status} ${spotted ? 'spot' : ''}`}
                        style={{ ['--i' as string]: i }}
                      >
                        <span className="adm-q-time">
                          <strong>{b.time}</strong>
                          <small>ถึง {b.end}</small>
                        </span>

                        <span className="adm-q-node" aria-hidden>
                          <i />
                        </span>

                        <button className="adm-q-who" onClick={() => onOpen(b.email)}>
                          <span className="adm-q-line">
                            <span className="adm-q-code">A{String(b.queue).padStart(2, '0')}</span>
                            <strong>{p?.name ?? 'ผู้สมัคร'}</strong>
                            {when === 'live' && <em className="adm-q-now">กำลังสัมภาษณ์</em>}{' '}
                          </span>
                          <small>{[p?.university, p?.major].filter(Boolean).join(' · ') || realEmail(b.email) || formatPhone(p?.phone ?? '')}</small>
                          <small className="adm-q-ev">{eventName(b.eventId)}</small>
                          {b.note && <small className="adm-q-note">“{b.note}”</small>}
                        </button>

                        <span className="adm-q-meet">
                          {link ? (
                            <>
                              <a className="adm-meet" href={link} target="_blank" rel="noreferrer">
                                <Video width={16} height={16} />
                                เข้าห้อง Meet
                              </a>
                              <button
                                className="adm-icon sm"
                                aria-label={`คัดลอกลิงก์ Meet ของ ${p?.name ?? 'ผู้สมัคร'}`}
                                onClick={() => {
                                  void navigator.clipboard?.writeText(link)
                                  toast('คัดลอกลิงก์ Meet แล้ว')
                                }}
                              >
                                <Copy width={16} height={16} />
                              </button>
                            </>
                          ) : (
                            <small className="adm-dim">{noLinkLabel(b)}</small>
                          )}
                        </span>

                        <Dropdown
                          size="compact"
                          className="adm-select"
                          label="สถานะการสัมภาษณ์"
                          options={STATUS_OPTIONS}
                          value={b.status}
                          onChange={(v) => {
                            const s = v as InterviewStatus
                            updateBooking(b.email, { status: s })
                            toast(`${p?.name ?? 'ผู้สมัคร'}: ${INTERVIEW_LABEL[s]}`)
                          }}
                        />
                      </motion.li>
                    )
                  })}
                </AnimatePresence>
              </ol>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
