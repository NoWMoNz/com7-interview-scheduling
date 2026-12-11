import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { dateKey } from '../data'
import { linkFor, noLinkLabel, setLinks, shortLink, useStore } from '../store'
import { Confirm } from './Confirm'
import { DayCalendar, DayHeading, useDayCounts } from './DayCalendar'
import { EventSelect } from './EventSelect'
import { IcLink } from './icons'

type Props = {
  store: ReturnType<typeof useStore>
  day: Date
  onDay: (d: Date) => void
  eventId: string
  onEvent: (id: string) => void
  toast: (t: string) => void
}

function checkUrl(raw: string): string | null {
  const v = raw.trim()
  if (!v) return 'กรุณาวางลิงก์สัมภาษณ์ก่อน'
  try {
    const u = new URL(v)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error()
    if (!u.hostname.includes('.')) throw new Error()
    return null
  } catch {
    return 'ลิงก์ไม่ถูกต้อง ต้องขึ้นต้นด้วย https:// เช่น https://meet.google.com/abc-defg-hij'
  }
}

export function LinksPage({ store, day, onDay, eventId, onEvent, toast }: Props) {
  const [url, setUrl] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [askAll, setAskAll] = useState(false)

  const key = dateKey(day)
  const counts = useDayCounts(store.bookings, eventId)
  const people = useMemo(() => new Map(store.accounts.map((a) => [a.email.toLowerCase(), a])), [store.accounts])
  const rows = useMemo(
    () =>
      store.bookings
        .filter((b) => b.date === key && (eventId === 'all' || b.eventId === eventId))
        .sort((a, b) => a.time.localeCompare(b.time)),
    [store.bookings, key, eventId],
  )

  // a different day means a different list: start the selection over
  const [shownKey, setShownKey] = useState(key)
  if (shownKey !== key) {
    setShownKey(key)
    setPicked(new Set())
  }

  const visiblePicked = rows.filter((b) => picked.has(b.email))
  const allOn = rows.length > 0 && visiblePicked.length === rows.length
  const custom = rows.filter((b) => b.link).length

  const toggle = (email: string) =>
    setPicked((p) => {
      const n = new Set(p)
      if (n.has(email)) n.delete(email)
      else n.add(email)
      return n
    })

  const attach = (emails: string[]) => {
    const problem = checkUrl(url)
    if (problem) return setErr(problem)
    setLinks(emails, url.trim())
    toast(`แนบลิงก์ให้ ${emails.length} คนแล้ว`)
    setPicked(new Set())
    setUrl('')
    setErr(null)
  }

  return (
    <section className="adm-page">
      <header className="adm-head">
        <div>
          <h1>แนบลิงก์สัมภาษณ์</h1>
          <p className="adm-sub">ทุกคนมีห้อง Google Meet อัตโนมัติ แนบลิงก์ใหม่เมื่ออยากใช้ห้องอื่น ผู้สมัครเห็นลิงก์ล่าสุดทันที</p>
        </div>
      </header>

      <div className="adm-split">
        <aside className="adm-split-side">
          <DayCalendar day={day} onDay={onDay} counts={counts} />
        </aside>

        <div className="adm-split-main">
          <DayHeading day={day} count={rows.length} />

          <div className="adm-tools">
            <EventSelect events={store.events} value={eventId} onChange={onEvent} />
          </div>

          <div className="adm-linkbar">
            <label className="adm-linkbar-field">
              <span className="sr-only">ลิงก์สัมภาษณ์</span>
              <IcLink width={18} height={18} />
              <input
                className={`adm-search ${err ? 'bad' : ''}`}
                type="url"
                inputMode="url"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value)
                  setErr(null)
                }}
                placeholder="วางลิงก์ เช่น https://meet.google.com/abc-defg-hij"
              />
            </label>
            <button
              className="adm-btn primary"
              disabled={visiblePicked.length === 0}
              onClick={() => attach(visiblePicked.map((b) => b.email))}
            >
              แนบให้ที่เลือก
              {visiblePicked.length > 0 && ` (${visiblePicked.length})`}
            </button>
            <button
              className="adm-btn"
              disabled={rows.length === 0}
              onClick={() => {
                const problem = checkUrl(url)
                if (problem) return setErr(problem)
                setAskAll(true)
              }}
            >
              แนบให้ทั้งวัน
            </button>
          </div>
          <AnimatePresence initial={false}>
            {err && (
              <motion.p
                className="adm-err adm-err-bar"
                role="alert"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
              >
                {err}
              </motion.p>
            )}
          </AnimatePresence>

          <div className="adm-panel">
            {rows.length === 0 ? (
              <div className="adm-empty">
                <strong>ยังไม่มีคิวสัมภาษณ์ในวันนี้</strong>
                <span>เลือกวันที่มีตัวเลขในปฏิทินเพื่อดูคิว</span>
              </div>
            ) : (
              <>
                <div className="adm-links-head">
                  <label className="adm-check">
                    <input
                      type="checkbox"
                      checked={allOn}
                      ref={(el) => {
                        if (el) el.indeterminate = visiblePicked.length > 0 && !allOn
                      }}
                      onChange={() => setPicked(allOn ? new Set() : new Set(rows.map((b) => b.email)))}
                    />
                    <span>เลือกทั้งหมด</span>
                  </label>
                  <span className="adm-dim">
                    {rows.length} คิว · แนบเอง {custom} · อัตโนมัติ {rows.length - custom}
                  </span>
                </div>
                <ul className="adm-links">
                  {rows.map((b) => {
                    const p = people.get(b.email.toLowerCase())
                    const link = linkFor(b)
                    const on = picked.has(b.email)
                    return (
                      <li key={b.email} className={on ? 'on' : ''}>
                        <label className="adm-check">
                          <input type="checkbox" checked={on} onChange={() => toggle(b.email)} />
                          <span className="adm-q-code">A{String(b.queue).padStart(2, '0')}</span>
                          <span className="adm-links-time">{b.time}</span>
                          <span className="adm-links-who">{p?.name ?? b.email}</span>
                        </label>
                        {link ? (
                          <a className="adm-links-url" href={link} target="_blank" rel="noreferrer" title={link}>
                            {shortLink(link)}
                          </a>
                        ) : (
                          <span className="adm-links-url adm-dim">{noLinkLabel(b)}</span>
                        )}
                        <span className={`adm-badge ${b.link ? 'r-pass' : 'r-pending'}`}>
                          {b.link ? 'แนบเอง' : 'อัตโนมัติ'}
                        </span>
                        {b.link ? (
                          <button
                            className="adm-link"
                            onClick={() => {
                              setLinks([b.email], undefined)
                              toast(`${p?.name ?? b.email}: กลับไปใช้ลิงก์อัตโนมัติ`)
                            }}
                          >
                            คืนค่าอัตโนมัติ
                          </button>
                        ) : (
                          <span />
                        )}
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
          </div>
        </div>
      </div>

      <Confirm
        open={askAll}
        title={`แนบลิงก์ให้ทั้ง ${rows.length} คนในวันนี้?`}
        confirmLabel="แนบลิงก์ทั้งหมด"
        onCancel={() => setAskAll(false)}
        onConfirm={() => {
          setAskAll(false)
          attach(rows.map((b) => b.email))
        }}
      >
        ทุกคิวของวันนี้จะใช้ลิงก์ <strong>{shortLink(url.trim())}</strong> แทนลิงก์เดิม
        {custom > 0 && ` รวมถึง ${custom} คนที่เคยแนบลิงก์ไว้แล้ว`}
      </Confirm>
    </section>
  )
}
