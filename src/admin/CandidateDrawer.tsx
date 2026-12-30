import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { dateKey, formatLong, formatShort, today } from '../data'
import { eventLabel, interviewDays, placeLabel } from '../events'
import { Dropdown } from './Dropdown'
import { applicationGroups, contactEmail, realEmail } from '../application'
import type { HrNotes } from '../../supabase/functions/_shared/person'
import { ApplicationSheet } from './ApplicationSheet'
import { overQuota, quotaLine, type Quota } from '../quota'
import { Confirm } from './Confirm'
import { downloadResume as fetchResume, isAnnounced, linkFor, findHrNotes, findQuota, findShop, moveBooking, noLinkLabel, parseKey, reviewAccount, shortLink, slotsForEvent, updateBooking, useStore, type Booking, type InterviewStatus, type Result, type Role, type Shop } from '../store'
import { INTERVIEW_LABEL, INTERVIEW_STATUSES, NEEDS_REASON, RESULTS, RESULT_LABEL, formatPhone, formatStamp, initial } from './labels'
import { IcClose } from './icons'
import { Segmented } from './Segmented'

type Props = {
  email: string | null
  store: ReturnType<typeof useStore>
  onClose: () => void
  toast: (t: string) => void
  /** only an admin can move a candidate to another event */
  role: Role
}

export function CandidateDrawer({ email, store, onClose: leave, toast, role }: Props) {
  // a decision being checked is not saved yet: closing now would lose it, or ask "over quota?" on a closed drawer
  const busyRef = useRef(false)
  const onClose = useCallback(() => {
    if (busyRef.current) toast('กำลังเช็คโควต้าร้าน รอสักครู่')
    else leave()
  }, [leave, toast])

  useEffect(() => {
    if (!email) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [email, onClose])

  const account = email ? store.accounts.find((a) => a.email.toLowerCase() === email.toLowerCase()) : undefined

  return (
    <AnimatePresence>
      {email && account && (
        <>
          <motion.div
            className="adm-scrim"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.aside
            key="drawer"
            className="adm-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={`ข้อมูลผู้สมัคร ${account.name}`}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 36 }}
          >
            {/* keyed so the decision form resets when another candidate opens */}
            <DrawerBody key={account.email} email={account.email} store={store} onClose={onClose} busyRef={busyRef} toast={toast} role={role} />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

/** the file names every shop "ID9 : BN-Zeer-…": the ID is shown on its own sign, so the name leaves that prefix out */
const plainShopName = (name: string) => name.replace(/^ID\d+\s*:\s*/i, '')

function DrawerBody({ email, store, onClose, busyRef, toast, role }: Omit<Props, 'email'> & { email: string; busyRef: RefObject<boolean> }) {
  const a = store.accounts.find((x) => x.email.toLowerCase() === email.toLowerCase())!
  const b = store.bookings.find((x) => x.email.toLowerCase() === email.toLowerCase())
  const ev = b && store.events.find((e) => e.id === b.eventId)
  const place = placeLabel(ev, a.sheet)
  const saved: Result = a.result ?? 'pending'
  const [result, setResult] = useState<Result>(saved)
  const [reason, setReason] = useState(a.reason ?? '')
  const [err, setErr] = useState<string | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const [sheet, setSheet] = useState(false)
  // what HR noted at their own interview, read from the applicant sheet as the drawer opens
  const [hr, setHr] = useState<HrNotes | null>(null)
  useEffect(() => {
    void findHrNotes(email).then(setHr)
  }, [email])
  const hrRows = (
    [
      ['ผล', hr?.result],
      ['คะแนน', hr?.score],
      ['ผู้สัมภาษณ์', hr?.ta],
      ['บุคลิก', hr?.personality],
      ['เหมาะสมร้าน', hr?.fit],
      ['บันทึก', hr?.detail],
    ] as const
  ).filter(([, v]) => v)
  const [moving, setMoving] = useState(false)
  const app = store.applications.find((x) => x.email.toLowerCase() === email.toLowerCase())
  const mail = app ? contactEmail(app) : realEmail(a.email)
  // the application is long: parts fold, and only the job part is open to start with
  const groups = app
    ? [
        ...applicationGroups(app, place),
        // only applications filed while the form still had a resume page carry a file
        ...(app.resume ? [{ title: 'เรซูเม่', rows: [['ไฟล์', app.resume.name]] as [string, string][] }] : []),
      ]
    : []
  const [openGroups, setOpenGroups] = useState<string[]>(['งานที่สมัคร'])
  const toggle = (t: string) => setOpenGroups((o) => (o.includes(t) ? o.filter((x) => x !== t) : [...o, t]))
  const allOpen = groups.length > 0 && openGroups.length >= groups.length

  // the attached PDF if there is one; otherwise the sheet the system builds from the form
  const downloadResume = async () => {
    const blob = app?.resume ? await fetchResume(email) : null
    if (!blob || !app?.resume) return setSheet(true)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = app.resume.name
    link.click()
    URL.revokeObjectURL(url)
  }

  useEffect(() => closeRef.current?.focus(), [])

  const needsReason = NEEDS_REASON.includes(result)
  const isPass = result === 'pass'

  // a pass names the shop: the interviewer types its ID and the full name and BU appear under it
  const [shopId, setShopId] = useState(a.store?.id ?? '')
  const [looked, setLooked] = useState<{ id: string; shop: Shop | null | undefined } | null>(null)
  const wanted = shopId.trim()
  const known = wanted && a.store?.id === wanted ? a.store : null
  useEffect(() => {
    if (!isPass || !wanted || known) return
    const id = window.setTimeout(() => void findShop(wanted).then((shop) => setLooked({ id: wanted, shop })), 250)
    return () => window.clearTimeout(id)
  }, [isPass, wanted, known])
  // the shop for the ID typed now: a shop, null (no such ID), undefined (could not ask), 'checking'
  const shop: Shop | null | undefined | 'checking' = !wanted ? null : (known ?? (looked?.id === wanted ? looked.shop : 'checking'))
  const shopKind = !wanted ? 'idle' : shop === 'checking' ? 'wait' : shop ? 'ok' : shop === undefined ? 'error' : 'none'

  const dirty =
    result !== saved ||
    (needsReason && reason.trim() !== (a.reason ?? '').trim()) ||
    (isPass && wanted !== (a.store?.id ?? ''))

  const found = isPass && shop && shop !== 'checking' ? shop : undefined
  const foundId = found?.id
  // the shop's places, read back under its name; asked again on save, since others fill them too
  const [places, setPlaces] = useState<{ id: string; q: Quota | undefined } | null>(null)
  useEffect(() => {
    if (foundId) void findQuota(foundId, email).then((q) => setPlaces({ id: foundId, q }))
  }, [foundId, email])
  const quota = found && places?.id === found.id ? places.q : undefined
  const full = !!quota && overQuota(quota) !== null

  // a save waits for the places: what was on the form when it was pressed, to drop it if the form moved on meanwhile
  const form = JSON.stringify([result, wanted, reason])
  const latestForm = useRef(form)
  useEffect(() => {
    latestForm.current = form
  }, [form])
  const [checking, setChecking] = useState(false)
  // the heading of the "over quota?" question while it is open
  const [ask, setAsk] = useState<string | null>(null)
  const [asked, setAsked] = useState('') // kept while the dialog fades out
  const closeAsk = useCallback(() => setAsk(null), [])

  const commit = () => {
    reviewAccount(a.email, result, needsReason ? reason.trim() : '', found)
    setAsk(null)
    setErr(null)
    toast(`บันทึกผล “${RESULT_LABEL[result]}” ให้${a.name}แล้ว`)
  }

  const save = async () => {
    if (needsReason && !reason.trim()) {
      setErr(`กรุณาระบุเหตุผลที่${result === 'fail' ? 'ไม่ผ่าน' : 'ผ่าน'}`)
      return
    }
    if (!isPass) return commit()
    if (!found) {
      setErr(shop === 'checking' ? 'กำลังค้นหาร้าน รอสักครู่แล้วบันทึกอีกครั้ง' : 'กรุณากรอก ID ร้านที่มีอยู่ในรายชื่อ')
      return
    }
    // already passed at this shop: the place is theirs, editing the reason asks nothing
    if (saved === 'pass' && a.store?.id === found.id) return commit()
    setChecking(true)
    busyRef.current = true
    const q = await findQuota(found.id, a.email)
    busyRef.current = false
    setChecking(false)
    if (latestForm.current !== form) return
    if (!q) {
      setErr('เช็คโควต้าร้านไม่ได้ตอนนี้ ตรวจอินเทอร์เน็ตแล้วกดบันทึกอีกครั้ง')
      return
    }
    setPlaces({ id: found.id, q })
    const over = overQuota(q)
    if (!over) return commit()
    setAsked(over)
    setAsk(over)
  }

  const link = b ? linkFor(b) : ''

  return (
    <div className="adm-drawer-in">
      <header className="adm-drawer-head">
        <span className="adm-ava lg" aria-hidden>
          {initial(a.name)}
        </span>
        <div className="adm-drawer-title">
          <h2>{a.name}</h2>
          <span className={`adm-badge r-${saved}`}>{RESULT_LABEL[saved]}</span>
        </div>
        <button ref={closeRef} className="adm-icon" onClick={onClose} aria-label="ปิด">
          <IcClose width={18} height={18} />
        </button>
      </header>

      <section className="adm-sec">
        <h3>ข้อมูลติดต่อ</h3>
        <dl className="adm-dl">
          <dt>เบอร์โทร</dt>
          <dd>{a.phone ? <a href={`tel:${a.phone}`}>{formatPhone(a.phone)}</a> : '—'}</dd>
          <dt>อีเมล</dt>
          <dd>{mail ? <a href={`mailto:${mail}`}>{mail}</a> : '—'}</dd>
        </dl>
      </section>

      <section className="adm-sec">
        <h3>การศึกษา</h3>
        <dl className="adm-dl">
          <dt>มหาวิทยาลัย</dt>
          <dd>{a.university || '—'}</dd>
          <dt>สาขา</dt>
          <dd>{a.major || '—'}</dd>
        </dl>
      </section>

      <section className="adm-sec">
        <div className="adm-sec-head">
          <h3>ใบสมัคร</h3>
          {app && (
            <button className="link-btn" onClick={() => setOpenGroups(allOpen ? [] : groups.map((g) => g.title))}>
              {allOpen ? 'พับทั้งหมด' : 'ขยายทั้งหมด'}
            </button>
          )}
        </div>
        {app ? (
          <>
            {groups.map((g) => (
              <AppGroup key={g.title} title={g.title} open={openGroups.includes(g.title)} onToggle={() => toggle(g.title)}>
                <dl className="adm-dl">
                  {g.rows.map(([k, v]) => (
                    <Fragment key={k}>
                      <dt>{k}</dt>
                      <dd className="adm-pre">{v}</dd>
                    </Fragment>
                  ))}
                </dl>
              </AppGroup>
            ))}
            <div className="adm-save">
              <button className="adm-btn" onClick={() => setSheet(true)}>
                ดูใบสมัคร
              </button>
              <button className="adm-btn" onClick={() => void downloadResume()}>
                {app.resume ? 'ดาวน์โหลดเรซูเม่' : 'ดาวน์โหลดใบสมัคร'}
              </button>
            </div>
            <AnimatePresence>
              {sheet && <ApplicationSheet key="sheet" application={app} place={place} onClose={() => setSheet(false)} />}
            </AnimatePresence>
          </>
        ) : (
          <p className="adm-dim">ยังไม่มีใบสมัคร</p>
        )}
      </section>

      {hrRows.length > 0 && (
        <section className="adm-sec">
          <h3>ผลรอบ HR</h3>
          <dl className="adm-dl">
            {hrRows.map(([k, v]) => (
              <Fragment key={k}>
                <dt>{k}</dt>
                <dd className="adm-pre">{v}</dd>
              </Fragment>
            ))}
          </dl>
        </section>
      )}

      <section className="adm-sec">
        <h3>การสัมภาษณ์</h3>
        {b ? (
          <>
            <dl className="adm-dl">
              <dt>อีเวนต์</dt>
              <dd>
                {ev ? eventLabel(ev) : '—'}
                {role === 'admin' && !moving && (
                  <button className="link-btn adm-move-btn" onClick={() => setMoving(true)}>
                    เปลี่ยนอีเวนต์
                  </button>
                )}
              </dd>
              <dt>วันเวลา</dt>
              <dd>
                {formatLong(parseKey(b.date))}
                <br />
                {b.time}–{b.end} น. · คิว A{String(b.queue).padStart(2, '0')}
              </dd>
              <dt>ห้อง</dt>
              <dd>
                {link ? (
                  <a href={link} target="_blank" rel="noreferrer">
                    {shortLink(link)}
                  </a>
                ) : (
                  <span className="adm-dim">{noLinkLabel(b)}</span>
                )}
                {link && !b.link && <small className="adm-dim"> · อัตโนมัติ</small>}
              </dd>
              {b.note && (
                <>
                  <dt>ข้อความจากผู้สมัคร</dt>
                  <dd>“{b.note}”</dd>
                </>
              )}
            </dl>
            <AnimatePresence initial={false}>
              {moving && (
                <motion.div
                  className="adm-move"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <MoveEvent
                    booking={b}
                    store={store}
                    onCancel={() => setMoving(false)}
                    onMoved={(name) => {
                      setMoving(false)
                      toast(`ย้าย${a.name}ไปอีเวนต์ ${name} แล้ว`)
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>
            <Segmented
              label="สถานะการสัมภาษณ์"
              value={b.status}
              onChange={(s: InterviewStatus) => {
                updateBooking(b.email, { status: s })
                toast(`${a.name}: ${INTERVIEW_LABEL[s]}`)
              }}
              options={INTERVIEW_STATUSES.map((s: InterviewStatus) => ({
                value: s,
                label: INTERVIEW_LABEL[s],
                tone: s === 'done' ? ('ok' as const) : s === 'noshow' ? ('bad' as const) : undefined,
              }))}
            />
          </>
        ) : (
          <p className="adm-dim">ยังไม่ได้จองคิวสัมภาษณ์</p>
        )}
      </section>

      <section className="adm-sec">
        <h3>ผลพิจารณา</h3>
        <Segmented
          flush
          label="ผลพิจารณา"
          value={result}
          onChange={(r) => {
            setResult(r)
            setErr(null)
          }}
          options={RESULTS.map((r) => ({
            value: r,
            label: RESULT_LABEL[r],
            tone: r === 'pass' ? ('ok' as const) : r === 'fail' ? ('bad' as const) : undefined,
          }))}
        />

        {/* a pass names the shop first: the ID is typed, the shop it matches is read back under the field */}
        <AnimatePresence initial={false}>
          {isPass && (
            <motion.div
              className="adm-shop"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
            >
              <label className="adm-shopfield">
                <span>ร้านที่ไปฝึกงาน</span>
                <span className={`adm-shopbox ${shopKind}`}>
                  <b aria-hidden>ID</b>
                  <input
                    value={shopId}
                    onChange={(e) => {
                      setShopId(e.target.value.replace(/\D/g, ''))
                      setErr(null)
                    }}
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="เช่น 9"
                    aria-label="ID ร้านที่ไปฝึกงาน"
                  />
                  {shopKind === 'wait' && <span className="adm-shopbox-spin" aria-hidden />}
                </span>
              </label>

              {/* the field's note: always one line, so the form keeps its height while the ID is typed */}
              <p className={`adm-shopnote ${shopKind} ${full ? 'full' : ''}`} aria-live="polite">
                {shopKind === 'idle' ? (
                  'ใส่ ID ร้าน แล้วชื่อร้านจะขึ้นให้ตรวจตรงนี้'
                ) : shopKind === 'wait' ? (
                  'กำลังค้นหาร้าน…'
                ) : shop && shop !== 'checking' ? (
                  <>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                    <span>
                      <strong>{plainShopName(shop.name)}</strong>
                      {shop.bu && ` · ${shop.bu}`}
                      {quota && <span className="adm-shopquota">{quotaLine(quota)}</span>}
                    </span>
                  </>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="m6 6 12 12M18 6 6 18" />
                    </svg>
                    {shopKind === 'error'
                      ? 'ค้นหาร้านไม่ได้ตอนนี้ ตรวจอินเทอร์เน็ตแล้วลองพิมพ์อีกครั้ง'
                      : 'ไม่พบร้านรหัสนี้ ตรวจเลข ID อีกครั้ง'}
                  </>
                )}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {needsReason && (
            <motion.label
              className="adm-reason"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
            >
              <span>เหตุผล{result === 'fail' ? 'ที่ไม่ผ่าน' : 'ที่ผ่าน'}</span>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value)
                  setErr(null)
                }}
                placeholder="ผู้สมัครจะไม่เห็นข้อความนี้"
              />
            </motion.label>
          )}
        </AnimatePresence>

        {err && (
          <p className="adm-err" role="alert">
            {err}
          </p>
        )}

        {ev && (
          <p className="adm-hint">
            {isAnnounced(ev)
              ? 'ผู้สมัครเห็นผลแล้ว ถ้าบันทึกผลใหม่ ผู้สมัครจะเห็นทันที'
              : ev.announceAt
                ? `ตั้งเวลาประกาศผลไว้ ${formatStamp(ev.announceAt)} ก่อนถึงเวลานั้นผู้สมัครยังไม่เห็นผล`
                : 'ยังไม่ประกาศผล ผู้สมัครยังไม่เห็นผลนี้'}
          </p>
        )}

        <div className="adm-save">
          <button className="btn-brand" onClick={() => void save()} disabled={!dirty || checking}>
            บันทึกผล
          </button>
          {dirty ? (
            <small className="adm-dirty">มีการแก้ไขที่ยังไม่บันทึก</small>
          ) : (
            a.reviewedAt && <small className="adm-dim">บันทึกล่าสุด {formatStamp(a.reviewedAt)}</small>
          )}
        </div>
        <Confirm open={ask !== null} title={asked} confirmLabel="ยืนยัน" cancelLabel="ไม่" onConfirm={commit} onCancel={closeAsk}>
          คุณจะรับเกินโควต้าใช่ไหม
        </Confirm>
      </section>
    </div>
  )
}

/** an admin moves a booking to another event: pick the event, then a day and a time that still has a seat */
function MoveEvent({
  booking,
  store,
  onCancel,
  onMoved,
}: {
  booking: Booking
  store: ReturnType<typeof useStore>
  onCancel: () => void
  onMoved: (eventName: string) => void
}) {
  const others = store.events.filter((e) => e.id !== booking.eventId)
  const [eventId, setEventId] = useState(others[0]?.id ?? '')
  const ev = others.find((e) => e.id === eventId)
  const days = ev ? interviewDays(ev).filter((d) => d >= today()) : []
  const [dayKey, setDayKey] = useState('')
  const day = days.find((d) => dateKey(d) === dayKey) ?? days[0]
  const slots = ev && day ? slotsForEvent(ev, day, booking.email).filter((s) => !s.taken) : []
  const [time, setTime] = useState('')
  const slot = slots.find((s) => s.time === time) ?? slots[0]

  if (others.length === 0) {
    return (
      <div className="adm-move-in">
        <p className="adm-dim">ยังไม่มีอีเวนต์อื่นให้ย้ายไป</p>
        <button className="adm-link" onClick={onCancel}>
          ปิด
        </button>
      </div>
    )
  }

  return (
    <div className="adm-move-in">
      <Dropdown
        label="อีเวนต์ที่จะย้ายไป"
        options={others.map((e) => ({ value: e.id, label: eventLabel(e), hint: e.active ? undefined : 'ปิดรับสมัครแล้ว', muted: !e.active }))}
        value={eventId}
        onChange={(v) => {
          setEventId(v)
          setDayKey('')
          setTime('')
        }}
      />
      {days.length === 0 ? (
        <p className="adm-dim">อีเวนต์นี้ไม่มีวันสัมภาษณ์เหลือแล้ว</p>
      ) : (
        <div className="adm-two">
          <Dropdown
            label="วันสัมภาษณ์"
            options={days.map((d) => ({ value: dateKey(d), label: formatShort(d) }))}
            value={day ? dateKey(day) : ''}
            onChange={(v) => {
              setDayKey(v)
              setTime('')
            }}
          />
          {slots.length > 0 ? (
            <Dropdown
              label="เวลา"
              options={slots.map((s) => ({ value: s.time, label: `${s.time}–${s.end} น.`, hint: `ว่าง ${s.left} ที่` }))}
              value={slot?.time ?? ''}
              onChange={setTime}
            />
          ) : (
            <p className="adm-dim">วันนี้คิวเต็มแล้ว</p>
          )}
        </div>
      )}
      <div className="adm-save">
        <button
          className="btn-brand"
          disabled={!ev || !day || !slot}
          onClick={() => {
            if (!ev || !day || !slot) return
            moveBooking(booking.email, ev.id, dateKey(day), slot)
            onMoved(eventLabel(ev))
          }}
        >
          ย้ายอีเวนต์
        </button>
        <button className="adm-link" onClick={onCancel}>
          ยกเลิก
        </button>
      </div>
    </div>
  )
}

function AppGroup({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className={`adm-app-group ${open ? 'open' : ''}`}>
      <button type="button" className="adm-app-head" aria-expanded={open} onClick={onToggle}>
        <span>{title}</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            className="adm-app-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="adm-app-inner">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
