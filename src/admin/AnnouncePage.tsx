import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { eventLabel, type EventDef } from '../events'
import { announceEvent, retractAnnouncement, type Result, type useStore } from '../store'
import { ResultStep } from '../steps/ResultStep'
import { Confirm } from './Confirm'
import { IcBack } from './icons'
import type { AdminPage, GoOpts } from './insights'
import { REGIONS, RESULT_LABEL, formatStamp } from './labels'
import { PlaceFilter } from './PlaceFilter'
import { placeChoices } from './places'
import { inPlace, type PlaceFilter as Place } from '../regions'
import { AdmDateTime } from './Pickers'
import { Segmented } from './Segmented'

const localToday = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

type Store = ReturnType<typeof useStore>

type Props = {
  store: Store
  /** the event opened from the list; 'all' = the list */
  eventId: string
  onEvent: (id: string) => void
  place: Place
  onPlace: (v: Place) => void
  onGo: (page: AdminPage, opts?: GoOpts) => void
  toast: (t: string) => void
}

/** what HR has recorded for the people who booked an event */
function tally(store: Store, evId: string) {
  const t = { pass: 0, fail: 0, pending: 0, total: 0 }
  for (const b of store.bookings) {
    if (b.eventId !== evId) continue
    const a = store.accounts.find((x) => x.email.toLowerCase() === b.email.toLowerCase())
    if (!a) continue
    const r: Result = a.result ?? 'pending'
    t[r]++
    t.total++
  }
  return t
}

type AnnState = 'none' | 'scheduled' | 'live'
const stateOf = (ev: EventDef, now: number): AnnState => (!ev.announceAt ? 'none' : ev.announceAt > now ? 'scheduled' : 'live')

const STATE_LABEL: Record<AnnState, string> = { none: 'ยังไม่ประกาศ', scheduled: 'ตั้งเวลาไว้', live: 'ประกาศแล้ว' }
/** badge colour classes: grey, amber, green */
const STATE_BADGE: Record<AnnState, string> = { none: 'pending', scheduled: 'keep', live: 'pass' }

export function AnnouncePage({ store, eventId, onEvent, place, onPlace, onGo, toast }: Props) {
  const reduce = useReducedMotion()
  const [now, setNow] = useState(() => Date.now())
  // a scheduled time can pass while the page is open
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15000)
    return () => window.clearInterval(id)
  }, [])

  const ev = store.events.find((e) => e.id === eventId)
  const list = store.events.filter((e) => inPlace(place, e)).sort((a, b) => b.createdAt - a.createdAt)
  const choices = useMemo(() => placeChoices(store, REGIONS, place), [store, place])

  return (
    <section className="adm-page">
      <header className="adm-head">
        <div>
          {ev && (
            <button type="button" className="adm-crumb" onClick={() => onEvent('all')}>
              <IcBack width={16} height={16} />
              ประกาศผลทุกอีเวนต์
            </button>
          )}
          <h1>{ev ? eventLabel(ev) : 'ประกาศผล'}</h1>
        </div>
        {/* narrows the list; an opened event is already one region and BU */}
        {!ev && <PlaceFilter people={store.events} {...choices} value={place} onChange={onPlace} />}
      </header>

      {/* the list and an event's page swap with a short fade, so pressing the menu again does not jump */}
      <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={ev ? `ev-${ev.id}` : list.length === 0 ? 'empty' : 'list'}
        initial={{ opacity: 0, y: reduce ? 0 : 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reduce ? 0 : -6, transition: { duration: 0.12 } }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      >
      {ev ? (
        <EventAnnounce key={ev.id} ev={ev} store={store} now={now} onGo={onGo} toast={toast} />
      ) : list.length === 0 ? (
        <div className="adm-panel">
          <div className="adm-empty">
            <strong>{store.events.length === 0 ? 'ยังไม่มีอีเวนต์' : 'ยังไม่มีอีเวนต์ของภาคและ BU นี้'}</strong>
          </div>
        </div>
      ) : (
        <div className="adm-panel">
          <ul className="adm-ann-list">
            {list.map((e) => {
              const t = tally(store, e.id)
              const st = stateOf(e, now)
              return (
                <li key={e.id}>
                  {/* the whole row is the button, not just "จัดการ" */}
                  <button type="button" className="adm-ann-row" onClick={() => onEvent(e.id)}>
                    <div className="adm-ann-name">
                      <strong>{eventLabel(e)}</strong>
                      <small>
                        {t.total} คนจองคิว
                      </small>
                    </div>
                    <div className="adm-ann-counts">
                      <span className="adm-badge r-pass">ผ่าน {t.pass}</span>
                      <span className="adm-badge r-fail">ไม่ผ่าน {t.fail}</span>
                      <span className="adm-badge r-pending">ยังไม่ตัดสิน {t.pending}</span>
                    </div>
                    <div className="adm-ann-when">
                      <span className={`adm-badge r-${STATE_BADGE[st]}`}>{STATE_LABEL[st]}</span>
                      {e.announceAt && <small>{formatStamp(e.announceAt)}</small>}
                    </div>
                    <span className="adm-ann-manage">
                      จัดการ
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
      </motion.div>
      </AnimatePresence>
    </section>
  )
}

type DetailProps = {
  ev: EventDef
  store: Store
  now: number
  onGo: (page: AdminPage, opts?: GoOpts) => void
  toast: (t: string) => void
}

function EventAnnounce({ ev, store, now, onGo, toast }: DetailProps) {
  const t = tally(store, ev.id)
  const st = stateOf(ev, now)
  const [when, setWhen] = useState('') // datetime-local; empty = announce right away
  const [err, setErr] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<'announce' | 'retract' | null>(null)
  const [preview, setPreview] = useState<Result>('pass')

  const at = when ? new Date(when).getTime() : null

  const ask = () => {
    if (at !== null && !(at > Date.now())) {
      setErr('เลือกเวลาในอนาคต หรือเว้นว่างไว้เพื่อประกาศทันที')
      return
    }
    setErr(null)
    setConfirm('announce')
  }

  const doAnnounce = () => {
    announceEvent(ev.id, at ?? Date.now())
    toast(at ? `ตั้งเวลาประกาศผล ${eventLabel(ev)} เป็น ${formatStamp(at)} แล้ว` : `ประกาศผล ${eventLabel(ev)} แล้ว ผู้สมัครเห็นผลได้ทันที`)
    setConfirm(null)
    setWhen('')
  }

  const doRetract = () => {
    retractAnnouncement(ev.id)
    toast(`ยกเลิกการประกาศผล ${eventLabel(ev)} แล้ว`)
    setConfirm(null)
  }

  // the people counted in that tile, by name on the candidates page
  const showNames = (r: Result, name: string) => {
    const results = new Map(store.accounts.map((a) => [a.email.toLowerCase(), a.result ?? 'pending']))
    const emails = store.bookings.filter((b) => b.eventId === ev.id).map((b) => b.email.toLowerCase()).filter((e) => (results.get(e) ?? 'pending') === r)
    onGo('candidates', { spot: { text: `${eventLabel(ev)} · ${name} ${emails.length} คน`, emails } })
  }

  return (
    <div className="adm-ann-grid">
      {/* left: where this event stands, who is in it, and when it goes out — one card, read top to bottom */}
      <div className="adm-panel adm-ann-status">
        <div className="adm-ann-state">
          <span className={`adm-badge r-${STATE_BADGE[st]}`}>{STATE_LABEL[st]}</span>
          <span className="adm-ann-total">
            ผู้จองคิว <b>{t.total}</b> คน
          </span>
        </div>

        {st !== 'none' && (
          <p className="adm-ann-note">
            {st === 'scheduled' && `ผลจะเปิดให้ผู้สมัครเห็นเมื่อ ${formatStamp(ev.announceAt!)}`}
            {st === 'live' && `ผู้สมัครเห็นผลแล้วตั้งแต่ ${formatStamp(ev.announceAt!)} ถ้าแก้ผลหลังจากนี้ ผู้สมัครจะเห็นผลใหม่ทันที`}
          </p>
        )}

        {/* the whole event in one bar: pass, fail, not yet decided */}
        <div
          className={`adm-ann-bar ${t.total === 0 ? 'empty' : ''}`}
          role="img"
          aria-label={`ผ่าน ${t.pass} ไม่ผ่าน ${t.fail} ยังไม่ตัดสิน ${t.pending} คน`}
        >
          {/* a segment with nobody in it is left out: even at zero width it would add a gap and inset the bar */}
          {(['pass', 'fail', 'pending'] as const)
            .filter((r) => t[r] > 0)
            .map((r) => (
              <i key={r} className={r} style={{ flexGrow: t[r] }} />
            ))}
        </div>

        <div className="adm-ann-tiles">
          {(
            [
              ['pass', t.pass, RESULT_LABEL.pass],
              ['fail', t.fail, RESULT_LABEL.fail],
              ['pending', t.pending, 'ยังไม่ตัดสิน'],
            ] as const
          ).map(([r, n, name]) => (
            // each tile opens the candidates of this event with that result, so the count is one click from the names
            <button
              key={r}
              type="button"
              className={`adm-ann-tile ${r}`}
              disabled={n === 0}
              aria-label={`${name} ${n} คน${n > 0 ? ' — ดูรายชื่อ' : ''}`}
              onClick={() => showNames(r, name)}
            >
              <span>
                <i aria-hidden />
                {name}
              </span>
              <b>{n}</b>
              {n > 0 && (
                <svg className="adm-ann-go" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="m9 6 6 6-6 6" />
                </svg>
              )}
            </button>
          ))}
        </div>

        <div className="adm-ann-controls">
          {st !== 'live' && (
            <div className="adm-input">
              <span>ตั้งเวลาประกาศ (เว้นว่าง = ประกาศทันที)</span>
              <AdmDateTime
                label="ประกาศ"
                value={when}
                min={localToday()}
                onChange={(v) => {
                  setWhen(v)
                  setErr(null)
                }}
              />
            </div>
          )}
          {err && (
            <p className="adm-err" role="alert">
              {err}
            </p>
          )}
          {st !== 'live' && (
            <button className="adm-btn primary" onClick={ask} disabled={t.total === 0}>
              {when ? 'ตั้งเวลาประกาศ' : 'ประกาศผลตอนนี้'}
            </button>
          )}
          {st !== 'none' && (
            <button className="adm-btn" onClick={() => setConfirm('retract')}>
              ยกเลิกการประกาศ
            </button>
          )}
        </div>
      </div>

      <section className="adm-panel adm-ann-preview">
        <div className="adm-ann-prev-head">
          <div>
            <h2>ตัวอย่างหน้าที่ผู้สมัครเห็น</h2>
          </div>
          <Segmented
            label="ตัวอย่างผล"
            value={preview}
            onChange={setPreview}
            options={[
              { value: 'pass', label: RESULT_LABEL.pass, tone: 'ok' },
              { value: 'fail', label: RESULT_LABEL.fail, tone: 'bad' },
            ]}
          />
        </div>
        <div className="card">
          <ResultStep email="name@example.com" event={ev} result={preview} hasOthers preview />
        </div>
      </section>

      <Confirm
        open={confirm === 'announce'}
        title={at ? `ตั้งเวลาประกาศผล ${eventLabel(ev)}?` : `ประกาศผล ${eventLabel(ev)} ตอนนี้?`}
        confirmLabel={at ? 'ตั้งเวลาประกาศ' : 'ประกาศผล'}
        onConfirm={doAnnounce}
        onCancel={() => setConfirm(null)}
      >
        <p>
          {at ? `ผู้สมัคร ${t.total} คนจะเห็นผลเมื่อ ${formatStamp(at)}` : `ผู้สมัคร ${t.total} คนจะเห็นผลทันที`}: ผ่าน {t.pass} · ไม่ผ่าน {t.fail}
        </p>
        {t.pending > 0 && (
          <p>
            ยังมี {t.pending} คนที่ไม่ได้ตัดสิน คนที่สัมภาษณ์แล้วจะเห็นว่า “อยู่ระหว่างพิจารณา” ส่วนคนที่ยังไม่ได้สัมภาษณ์หรือไม่เข้าร่วมจะยังอยู่ที่หน้ารอสัมภาษณ์
          </p>
        )}
        <p>หลังประกาศ ถ้าแก้ผลของใครในหน้าผู้สมัคร คนนั้นจะเห็นผลใหม่ทันที</p>
      </Confirm>

      <Confirm
        open={confirm === 'retract'}
        title="ยกเลิกการประกาศผล?"
        confirmLabel="ยกเลิกการประกาศ"
        danger
        onConfirm={doRetract}
        onCancel={() => setConfirm(null)}
      >
        <p>ผู้สมัครจะกลับไปเห็นหน้ารอสัมภาษณ์ ผลที่บันทึกไว้ยังอยู่ครบ และประกาศใหม่ได้ภายหลัง</p>
      </Confirm>
    </div>
  )
}
