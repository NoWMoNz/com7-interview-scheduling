import { useCallback, useEffect, useState, type ComponentType, type SVGProps } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Toasts, type ToastItem } from '../components/Toast'
import { onStoreError, signOut, useStore, type Role } from '../store'
import { AdminLogin } from './AdminLogin'
import { QueuePage } from './QueuePage'
import { CandidatesPage } from './CandidatesPage'
import { CandidateDrawer } from './CandidateDrawer'
import { LinksPage } from './LinksPage'
import { UsersPage } from './UsersPage'
import { EventsPage } from './EventsPage'
import { EmailPrompt } from './EmailPrompt'
import { ProfileSetup } from './ProfileSetup'
import { myRegions } from '../regions'
import { AnnouncePage } from './AnnouncePage'
import { DashboardPage } from './DashboardPage'
import { Mascot, type Coach } from './Mascot'
import { SpotBar } from './SpotBar'
import type { AdminPage, GoOpts, Preset, Spot } from './insights'
import { IcBack, IcBook, IcDashboard, IcEvent, IcLink, IcLogout, IcMegaphone, IcPeople, IcQueue, IcUsers } from './icons'
import { HowToPage } from './HowToPage'
import type { StaffSlide } from './howtoSlides'
import { ROLE_LABEL, firstBusyDay, initial } from './labels'
import './admin.css'

type Page = AdminPage

type Item = { id: Page; label: string; roles: Role[]; icon: ComponentType<SVGProps<SVGSVGElement>> }

// grouped the way HR works: overview, the interview day, then set-up
const GROUPS: { label: string; items: Item[] }[] = [
  { label: '', items: [{ id: 'dashboard', label: 'แดชบอร์ด', roles: ['admin'], icon: IcDashboard }] },
  {
    label: 'สัมภาษณ์',
    items: [
      { id: 'queue', label: 'ตารางสัมภาษณ์', roles: ['admin', 'manager'], icon: IcQueue },
      { id: 'candidates', label: 'ผู้สมัคร', roles: ['admin', 'manager'], icon: IcPeople },
      { id: 'announce', label: 'ประกาศผล', roles: ['admin'], icon: IcMegaphone },
      { id: 'links', label: 'ลิงก์สัมภาษณ์', roles: ['admin'], icon: IcLink },
    ],
  },
  {
    label: 'จัดการ',
    items: [
      { id: 'events', label: 'อีเวนต์', roles: ['admin'], icon: IcEvent },
      { id: 'users', label: 'จัดการผู้ใช้', roles: ['admin'], icon: IcUsers },
    ],
  },
  { label: 'ช่วยเหลือ', items: [{ id: 'howto', label: 'วิธีใช้งาน', roles: ['admin', 'manager'], icon: IcBook }] },
]

let toastId = 0

export function AdminApp() {
  const store = useStore()
  const [page, setPage] = useState<Page>('dashboard') // interviewers can't see it and land on the queue
  const [day, setDay] = useState(() => firstBusyDay(store.bookings.map((b) => b.date)))
  const [open, setOpen] = useState<string | null>(null) // candidate email shown in the drawer
  const [pickedEvent, setPickedEvent] = useState('all') // event the pages are filtered to
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [preset, setPreset] = useState<Preset>({}) // filters the next page opens with (set by dashboard drill-downs)
  const [spot, setSpot] = useState<Spot | null>(null) // rows the helper sent the person to look at
  const [coach, setCoach] = useState<Coach | null>(null) // what the helper says on the how-to page
  const [editProfile, setEditProfile] = useState(false) // an interviewer changing their email and regions
  const closeProfile = useCallback(() => setEditProfile(false), [])
  const coachStep = useCallback((s: StaffSlide, i: number) => setCoach({ id: String(i), text: s.coach, face: s.helper, wave: s.wave }), [])

  /** one way to change page: the menu, the dashboard's marks and the helper all come through here */
  const goTo = (p: AdminPage, o?: GoOpts) => {
    setPage(p)
    if (o?.day) setDay(o.day)
    // pointing at something: widen to every event so it can't be filtered out of sight
    if (o?.spot) setPickedEvent('all')
    else if (o?.event) setPickedEvent(o.event)
    setPreset(o?.preset ?? {})
    setSpot(o?.spot ?? null)
  }

  const toast = useCallback((text: string) => {
    const id = ++toastId
    setToasts((t) => [...t.slice(-2), { id, text }])
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600)
  }, [])

  // a save that failed on the server shows up here
  useEffect(() => onStoreError(toast), [toast])

  // the signed-in account, read fresh: it may have been edited or deleted since login
  const me = store.userId ? store.staff.find((s) => s.userId === store.userId) : undefined

  // the queue opens on the first day with interviews, once the bookings of this account are in
  const meId = me?.userId
  const bookingDates = store.bookings.map((b) => b.date).join()
  const [dayFor, setDayFor] = useState<string | undefined>(undefined)
  if (meId && dayFor !== meId && bookingDates) {
    setDayFor(meId)
    setDay(firstBusyDay(bookingDates.split(',')))
  }

  if (!me) {
    return (
      <div className="adm">
        <AdminLogin
          onSuccess={(s) => {
            setPage('dashboard')
            toast(`สวัสดี${s.name} เข้าสู่ระบบแล้ว`)
          }}
        />
        <Toasts items={toasts} />
      </div>
    )
  }

  const logout = () => {
    setOpen(null)
    setEditProfile(false)
    void signOut()
  }

  const regions = me.role === 'manager' ? myRegions(me, store.events, store.interviewers) : []

  // an interviewer sees only their own regions: the ones they ticked, or HR picked on the event page. The server
  // already hides the rest of their data (see the interviewers_see_own_region migration); this keeps the lists to match.
  const mine =
    me.role === 'admin'
      ? null
      : new Set([...store.interviewers].filter(([, ids]) => ids.includes(me.userId)).map(([event]) => event))
  const view = mine ? { ...store, events: store.events.filter((e) => mine.has(e.id)) } : store
  const noRegion = !!mine && mine.size === 0

  // an event that was deleted since it was picked means "all"
  const eventId = pickedEvent !== 'all' && view.events.some((e) => e.id === pickedEvent) ? pickedEvent : 'all'

  const noRegionNotice = (
    <section className="adm-page">
      <div className="adm-panel">
        <div className="adm-empty">
          <strong>ยังไม่มีอีเวนต์ของภาคคุณ</strong>
          <span>เมื่อภาคที่คุณเลือกเปิดรับสมัคร คิวและผู้สมัครของภาคนั้นจะขึ้นที่นี่</span>
        </div>
      </div>
    </section>
  )

  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(me.role)) })).filter((g) => g.items.length > 0)
  const allowed = groups.flatMap((g) => g.items)
  const current = allowed.some((p) => p.id === page) ? page : 'queue' // role changed while on an admin-only page

  return (
    <div className="adm adm-shell">
      <aside className="adm-side">
        <nav className="adm-nav" aria-label="เมนูแอดมิน">
          {groups.map((g) => (
            <div className="adm-nav-group" key={g.items[0].id}>
              {g.label && <p className="adm-nav-label">{g.label}</p>}
              {g.items.map((n) => (
                <button
                  key={n.id}
                  className={`adm-nav-btn ${current === n.id ? 'on' : ''}`}
                  aria-current={current === n.id ? 'page' : undefined}
                  // pressing the page you are already on goes back to its start: on 'ประกาศผล' that is the list of events
                  onClick={() => (current === n.id && n.id === 'announce' && eventId !== 'all' ? setPickedEvent('all') : goTo(n.id))}
                >
                  {current === n.id && (
                    <motion.span layoutId="adm-nav-pill" className="adm-nav-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
                  )}
                  <span className="adm-nav-in">
                    <n.icon width={20} height={20} />
                    <span className="adm-nav-text">{n.label}</span>
                    {n.id === 'candidates' && <small>{view.accounts.length}</small>}
                  </span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="adm-me">
          <span className="adm-avatar" aria-hidden>
            {initial(me.name)}
          </span>
          <span className="adm-me-text">
            <strong>{me.name}</strong>
            <small>
              {ROLE_LABEL[me.role]}
              {me.title && ` · ${me.title}`}
            </small>
          </span>
          {me.role === 'manager' && (
            <button className="adm-me-out" onClick={() => setEditProfile(true)}>
              อีเมลและภาค
            </button>
          )}
          <button className="adm-me-out" onClick={logout}>
            <IcLogout width={18} height={18} />
            ออกจากระบบ
          </button>
        </div>
        <a className="adm-back" href="#/">
          <IcBack width={16} height={16} />
          ไปหน้าผู้สมัคร
        </a>
      </aside>

      <main className="adm-main">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
          >
            {spot && current !== 'dashboard' && <SpotBar spot={spot} onClear={() => setSpot(null)} />}
            {current === 'dashboard' && <DashboardPage store={store} eventId={eventId} onEvent={setPickedEvent} onGo={goTo} />}
            {current === 'queue' && noRegion && noRegionNotice}
            {current === 'queue' && !noRegion && (
              <QueuePage
                store={view}
                day={day}
                onDay={setDay}
                eventId={eventId}
                onEvent={setPickedEvent}
                onOpen={setOpen}
                toast={toast}
                initialFilter={preset.status}
                spot={spot}
              />
            )}
            {current === 'candidates' && noRegion && noRegionNotice}
            {current === 'candidates' && !noRegion && (
              <CandidatesPage
                store={view}
                eventId={eventId}
                onEvent={setPickedEvent}
                onOpen={setOpen}
                initialFilter={preset.result}
                initialQuery={preset.q}
                toast={toast}
                spot={spot}
              />
            )}
            {current === 'announce' && (
              <AnnouncePage store={store} eventId={eventId} onEvent={setPickedEvent} onGo={goTo} toast={toast} />
            )}
            {current === 'events' && <EventsPage store={store} toast={toast} spot={spot} editor={me.name} />}
            {current === 'links' && (
              <LinksPage store={store} day={day} onDay={setDay} eventId={eventId} onEvent={setPickedEvent} toast={toast} />
            )}
            {current === 'users' && <UsersPage store={store} me={me} toast={toast} />}
            {current === 'howto' && <HowToPage onDone={() => goTo('queue')} onStep={coachStep} />}
          </motion.div>
        </AnimatePresence>
      </main>

      <Mascot
        store={view}
        role={me.role}
        onGo={goTo}
        coach={current === 'howto' ? coach : null}
      />

      <CandidateDrawer email={open} store={view} onClose={() => setOpen(null)} toast={toast} role={me.role} />
      {me.role === 'manager' ? (
        <ProfileSetup
          key={me.userId}
          required={!me.email || regions.length === 0}
          open={editProfile}
          email={me.email ?? ''}
          regions={regions}
          onClose={closeProfile}
          onLogout={logout}
          toast={toast}
        />
      ) : (
        <EmailPrompt key={me.userId} needed={!me.email} toast={toast} />
      )}
      <Toasts items={toasts} />
    </div>
  )
}
