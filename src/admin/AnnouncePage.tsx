import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import type { EventDef } from '../events'
import { announceEvent, retractAnnouncement, type Account, type InterviewStatus, type Result, type useStore } from '../store'
import { ResultStep } from '../steps/ResultStep'
import { Confirm } from './Confirm'
import { EventSelect } from './EventSelect'
import type { AdminPage, GoOpts } from './insights'
import { INTERVIEW_LABEL, RESULT_LABEL, formatStamp } from './labels'
import { AdmDateTime } from './Pickers'
import { Segmented } from './Segmented'

const localToday = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

type Store = ReturnType<typeof useStore>

type Props = {
  store: Store
  eventId: string
  onEvent: (id: string) => void
  onOpen: (email: string) => void
  onGo: (page: AdminPage, opts?: GoOpts) => void
  toast: (t: string) => void
}

/** what HR has recorded for the people who booked an event */
function tally(store: Store, evId: string) {
  const t = { pass: 0, fail: 0, pending: 0, total: 0, undecided: [] as { a: Account; status: InterviewStatus }[] }
  for (const b of store.bookings) {
    if (b.eventId !== evId) continue
    const a = store.accounts.find((x) => x.email.toLowerCase() === b.email.toLowerCase())
    if (!a) continue
    const r: Result = a.result ?? 'pending'
    t[r]++
    t.total++
    if (r === 'pending') t.undecided.push({ a, status: b.status })
  }
  return t
}

type AnnState = 'none' | 'scheduled' | 'live'
const stateOf = (ev: EventDef, now: number): AnnState => (!ev.announceAt ? 'none' : ev.announceAt > now ? 'scheduled' : 'live')

const STATE_LABEL: Record<AnnState, string> = { none: 'ยังไม่ประกาศ', scheduled: 'ตั้งเวลาไว้', live: 'ประกาศแล้ว' }
/** badge colour classes: grey, amber, green */
const STATE_BADGE: Record<AnnState, string> = { none: 'pending', scheduled: 'keep', live: 'pass' }

export function AnnouncePage({ store, eventId, onEvent, onOpen, onGo, toast }: Props) {
  const reduce = useReducedMotion()
  const [now, setNow] = useState(() => Date.now())
  // a scheduled time can pass while the page is open
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15000)
    return () => window.clearInterval(id)
  }, [])

  const ev = store.events.find((e) => e.id === eventId)
  const list = [...store.events].sort((a, b) => b.createdAt - a.createdAt)

  return (
    <section className="adm-page">
      <header className="adm-head">
        <div>
          <h1>ประกาศผล</h1>
          <p className="adm-sub">
            บันทึกผลของแต่ละคนในหน้าผู้สมัครได้ตามสบาย ผู้สมัครจะเห็นผลก็ต่อเมื่อคุณประกาศผลของอีเวนต์นั้น ทันทีหรือตั้งเวลาไว้ล่วงหน้า
          </p>
        </div>
        <EventSelect events={store.events} value={ev ? ev.id : 'all'} onChange={onEvent} />
      </header>

      {/* the list and an event's page swap with a short fade, so pressing the menu again does not jump */}
      <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={list.length === 0 ? 'empty' : ev ? `ev-${ev.id}` : 'list'}
        initial={{ opacity: 0, y: reduce ? 0 : 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reduce ? 0 : -6, transition: { duration: 0.12 } }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      >
      {list.length === 0 ? (
        <div className="adm-panel">
          <div className="adm-empty">
            <strong>ยังไม่มีอีเวนต์</strong>
            <span>สร้างอีเวนต์และรับผู้สมัครก่อน แล้วค่อยกลับมาประกาศผลที่นี่</span>
          </div>
        </div>
      ) : ev ? (
        <EventAnnounce key={ev.id} ev={ev} store={store} now={now} onOpen={onOpen} onGo={onGo} toast={toast} />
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
                      <strong>{e.name}</strong>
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
  onOpen: (email: string) => void
  onGo: (page: AdminPage, opts?: GoOpts) => void
  toast: (t: string) => void
}

function EventAnnounce({ ev, store, now, onOpen, onGo, toast }: DetailProps) {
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
    toast(at ? `ตั้งเวลาประกาศผล ${ev.name} เป็น ${formatStamp(at)} แล้ว` : `ประกาศผล ${ev.name} แล้ว ผู้สมัครเห็นผลได้ทันที`)
    setConfirm(null)
    setWhen('')
  }

  const doRetract = () => {
    retractAnnouncement(ev.id)
    toast(`ยกเลิกการประกาศผล ${ev.name} แล้ว`)
    setConfirm(null)
  }

  return (
    <div className="adm-ann-grid">
      <div className="adm-panel adm-ann-status">
        <div className="adm-ann-state">
          <span className={`adm-badge r-${STATE_BADGE[st]}`}>{STATE_LABEL[st]}</span>
          <p>
            {st === 'none' && 'ผู้สมัครยังเห็นแค่หน้ารอสัมภาษณ์ ผลที่บันทึกไว้ยังไม่แสดง'}
            {st === 'scheduled' && `ผลจะเปิดให้ผู้สมัครเห็นเมื่อ ${formatStamp(ev.announceAt!)}`}
            {st === 'live' && `ผู้สมัครเห็นผลแล้วตั้งแต่ ${formatStamp(ev.announceAt!)} ถ้าแก้ผลหลังจากนี้ ผู้สมัครจะเห็นผลใหม่ทันที`}
          </p>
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
        {err && (
          <p className="adm-err" role="alert">
            {err}
          </p>
        )}
        {t.total === 0 && <p className="adm-hint">ยังไม่มีผู้จองคิวอีเวนต์นี้ จึงยังประกาศไม่ได้</p>}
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
            onClick={() => onGo('candidates', { event: ev.id, preset: { result: r } })}
          >
            <b>{n}</b>
            <span>{name}</span>
            {n > 0 && (
              <svg className="adm-ann-go" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m9 6 6 6-6 6" />
              </svg>
            )}
          </button>
        ))}
      </div>

      {t.pending > 0 && (
        <div className="adm-ann-warn" role="status">
          <strong>ยังมี {t.pending} คนที่ไม่ได้ตัดสินผล</strong>
          <span>ถ้าประกาศตอนนี้ คนที่สัมภาษณ์แล้วจะเห็นว่า “อยู่ระหว่างพิจารณา” ส่วนคนที่ยังไม่ได้สัมภาษณ์หรือไม่เข้าร่วมจะยังอยู่ที่หน้ารอสัมภาษณ์</span>
          <div className="adm-ann-people">
            {t.undecided.map(({ a, status }) => (
              <button key={a.email} onClick={() => onOpen(a.email)}>
                {a.name}
                {status !== 'done' && <small> · {INTERVIEW_LABEL[status]}</small>}
              </button>
            ))}
          </div>
          <div>
            <button className="adm-ghost" onClick={() => onGo('candidates', { event: ev.id, preset: { result: 'pending' } })}>
              ไปหน้าผู้สมัคร
            </button>
          </div>
        </div>
      )}

      <section className="adm-panel adm-ann-preview">
        <div className="adm-ann-prev-head">
          <div>
            <h2>ตัวอย่างหน้าที่ผู้สมัครเห็น</h2>
            <p className="adm-sub">เหตุผลที่บันทึกไว้ในผล “ผ่าน” และ “ไม่ผ่าน” จะไม่แสดงให้ผู้สมัครเห็น</p>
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
        title={at ? `ตั้งเวลาประกาศผล ${ev.name}?` : `ประกาศผล ${ev.name} ตอนนี้?`}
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
