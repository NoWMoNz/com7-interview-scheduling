// A stand-in for Supabase while the guide screenshots are taken: every request the page makes to the
// project is answered here, so the real database is never read or written and no Meet room is made.

const pad = (n) => String(n).padStart(2, '0')
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const today = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())

// next Monday at least 4 days out, so the calendar opens on a week with free days
let start = addDays(today, 4)
while (start.getDay() !== 1) start = addDays(start, 1)

export const DEMO = {
  userId: '00000000-0000-4000-8000-000000000001',
  email: 'somchai.demo@example.com',
  nationalId: '1103701234567',
  name: 'สมชาย ใจดี',
  phone: '0812345678',
  university: 'มหาวิทยาลัยเกษตรศาสตร์',
  major: 'บริหารธุรกิจ',
}

const event = (id, name, offset, createdMin) => ({
  id,
  name,
  book_from: iso(addDays(today, -10)),
  book_until: iso(addDays(start, 18)),
  interview_from: iso(addDays(start, offset)),
  interview_to: iso(addDays(start, offset + 18)),
  day_start: '09:00',
  day_end: '16:00',
  lunch: true,
  minutes: 30,
  capacity: 2,
  active: true,
  closed_days: [],
  announce_at: null,
  edits: [],
  created_at: new Date(Date.UTC(2026, 10, 1, 0, createdMin)).toISOString(),
})

export function makeMock() {
  const s = {
    events: [
      event('ev-central', 'ภาคกลาง', 0, 1),
      event('ev-north', 'ภาคเหนือ', 0, 2),
      event('ev-northeast', 'ภาคตะวันออกเฉียงเหนือ', 0, 3),
      event('ev-south', 'ภาคใต้', 0, 4),
    ],
    screening: 'in',
    signedIn: false,
    booking: null,
    review: null,
    application: null,
  }
  // a few seats already taken, so the calendar and the queue list look lived-in
  const usage = []
  for (const [k, t] of [[0, '09:00'], [0, '09:35'], [0, '10:10'], [1, '13:00'], [2, '09:00'], [2, '14:45']]) {
    const d = addDays(start, k)
    usage.push({ event_id: 'ev-central', date: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, time: t, taken: 2 })
  }
  s.usage = usage
  s.start = start
  return s
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')

function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600 * 24
  const user = {
    id: DEMO.userId,
    aud: 'authenticated',
    role: 'authenticated',
    email: DEMO.email,
    app_metadata: { provider: 'email' },
    user_metadata: {},
    created_at: new Date().toISOString(),
  }
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: DEMO.userId, email: DEMO.email, role: 'authenticated', aud: 'authenticated', exp })}.sig`
  return { access_token: token, token_type: 'bearer', expires_in: 86400, expires_at: exp, refresh_token: 'demo-refresh', user }
}

const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) })

/** answer every request to the Supabase project from the mock state */
export async function installMock(page, supabaseUrl, s) {
  await page.routeWebSocket(/realtime/, () => {}) // no live updates: never connects anywhere
  await page.route(`${supabaseUrl}/**`, async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const p = url.pathname
    const method = req.method()
    if (method === 'OPTIONS') {
      return route.fulfill({
        status: 200,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': 'GET,POST,PATCH,DELETE,PUT,OPTIONS',
        },
      })
    }

    if (p.startsWith('/auth/v1/token') || p === '/auth/v1/verify') {
      s.signedIn = true
      return json(route, session())
    }
    if (p.startsWith('/auth/v1/user')) return json(route, session().user)
    if (p.startsWith('/auth/v1/logout')) {
      s.signedIn = false
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } })
    }

    if (p === '/functions/v1/roster-check') return json(route, { status: 'ok', region: '' })
    // the way in: s.screening is what HR's sheet says about the demo candidate ('in' = passed)
    if (p === '/functions/v1/enter') {
      const slip = { name: DEMO.name, school: DEMO.university, ta: '', absent: '' }
      if (s.screening !== 'in') return json(route, { status: s.screening, ...slip })
      const person = {
        name: DEMO.name,
        nickname: 'ชาย',
        gender: 'ชาย',
        birthdate: '2005-03-05',
        address: '1 ถนนพหลโยธิน กรุงเทพมหานคร',
        email: DEMO.email,
        highestEducation: 'ปริญญาตรี',
        studyYear: 'ปี 3',
        institution: DEMO.university,
        major: DEMO.major,
        zones: 'กรุงเทพมหานคร นนทบุรี',
      }
      return json(route, { status: 'in', token: 'demo-hash', email: DEMO.email, phone: DEMO.phone, person, ...slip })
    }
    if (p.startsWith('/storage/v1/')) return json(route, { Key: 'resumes/demo.pdf' })

    if (p === '/rest/v1/rpc/book_slot') {
      const b = req.postDataJSON()
      s.booking = {
        email: DEMO.email,
        event_id: b.p_event_id,
        date: b.p_date,
        time: b.p_time,
        end_time: b.p_end,
        queue: b.p_queue,
        note: b.p_note ?? '',
        status: 'waiting',
        booked_at: new Date().toISOString(),
        link: null,
        meet_url: 'https://meet.google.com/abc-defg-hij',
        meet_status: 'ready',
      }
      return json(route, null)
    }

    const table = p.replace('/rest/v1/', '')
    if (method !== 'GET' && method !== 'HEAD') {
      if (table === 'applications') {
        const body = req.postDataJSON()
        s.application = Array.isArray(body) ? body[0] : body
      }
      if (table === 'bookings' && method === 'DELETE') s.booking = null
      return json(route, [], 201)
    }

    const me = s.signedIn
    switch (table) {
      case 'events':
        return json(route, s.events)
      case 'slot_usage': {
        const rows = s.usage.map((r) => ({ ...r }))
        if (s.booking) rows.push({ event_id: s.booking.event_id, date: s.booking.date, time: s.booking.time, taken: 1 })
        return json(route, rows)
      }
      case 'candidates':
        return json(route, me ? [{ email: DEMO.email, name: DEMO.name, phone: DEMO.phone, university: DEMO.university, major: DEMO.major, created_at: new Date().toISOString() }] : [])
      case 'reviews':
        return json(route, me && s.review ? [{ email: DEMO.email, ...s.review }] : [])
      case 'review_results':
        return json(route, me && s.review ? [{ email: DEMO.email, result: s.review.result, reviewed_at: s.review.reviewed_at, shop: null }] : [])
      case 'bookings':
        return json(route, me && s.booking ? [s.booking] : [])
      case 'applications':
        return json(route, me && s.application ? [{ email: DEMO.email, data: s.application.data ?? s.application }] : [])
      case 'stores':
        return json(route, null)
      default:
        return json(route, [])
    }
  })
}
