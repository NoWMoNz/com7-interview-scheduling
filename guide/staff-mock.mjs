// A stand-in for Supabase while the interviewer guide (ต้นสังกัด) is shot: one interviewer of ภาคกลาง and a day of
// interviews. Every request to the project is answered here, so the real database is never read or written.

const pad = (n) => String(n).padStart(2, '0')
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

export const MANAGER = {
  userId: '00000000-0000-4000-8000-0000000000a1',
  username: 'asm.central',
  password: 'demo1234',
  name: 'สมศักดิ์ ตั้งใจ',
  title: 'Area Sales Manager',
}

const PEOPLE = [
  ['นภัสสร แก้วมณี', 'มหาวิทยาลัยเกษตรศาสตร์', 'บริหารธุรกิจ'],
  ['ธนกฤต ศรีสุข', 'มหาวิทยาลัยธรรมศาสตร์', 'การตลาด'],
  ['พิมพ์ชนก วงศ์ไทย', 'มหาวิทยาลัยศรีนครินทรวิโรฒ', 'การจัดการ'],
  ['กมลชนก ทองดี', 'มหาวิทยาลัยมหิดล', 'บริหารธุรกิจ'],
  ['ณัฐวุฒิ บุญมา', 'มหาวิทยาลัยรามคำแหง', 'การตลาด'],
  ['ภูริภัทร สายสุวรรณ', 'มหาวิทยาลัยกรุงเทพ', 'นิเทศศาสตร์'],
  ['ชลธิชา มีสุข', 'มหาวิทยาลัยหอการค้าไทย', 'การจัดการ'],
  ['วรเมธ จันทร์เพ็ญ', 'มหาวิทยาลัยเกษตรศาสตร์', 'เศรษฐศาสตร์'],
  ['ปวีณา รุ่งเรือง', 'มหาวิทยาลัยธรรมศาสตร์', 'บริหารธุรกิจ'],
  ['กิตติพัฒน์ ใจงาม', 'มหาวิทยาลัยศิลปากร', 'การตลาด'],
]
const mail = (i) => `candidate${pad(i + 1)}.demo@example.com`

export const SHOP = { id: '101', name: 'ID101 : Studio 7 สาขาตัวอย่าง', bu: 'Studio 7' }

/** `day` = the interview day the guide shows (the browser clock is set to that morning) */
export function makeStaffMock(day) {
  const ev = (id, name, created) => ({
    id,
    name,
    book_from: iso(addDays(day, -20)),
    book_until: iso(addDays(day, 10)),
    interview_from: iso(addDays(day, -3)),
    interview_to: iso(addDays(day, 14)),
    day_start: '09:00',
    day_end: '16:00',
    lunch: true,
    minutes: 30,
    capacity: 2,
    active: true,
    closed_days: [],
    announce_at: null,
    edits: [],
    created_at: new Date(Date.UTC(2026, 10, 1, 0, created)).toISOString(),
  })
  const events = [ev('ev-central', 'ภาคกลาง', 1), ev('ev-north', 'ภาคเหนือ', 2)]

  // the day on screen: two done, one no-show, one in the room now, the rest later
  const today = [
    ['09:00', 'done'], ['09:30', 'done'], ['10:00', 'noshow'], ['10:30', 'waiting'],
    ['11:00', 'waiting'], ['13:00', 'waiting'], ['13:30', 'waiting'], ['14:00', 'waiting'],
  ]
  const end = (t) => {
    const [h, m] = t.split(':').map(Number)
    const x = h * 60 + m + 30
    return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`
  }
  const bookings = today.map(([time, status], i) => ({
    email: mail(i),
    event_id: 'ev-central',
    date: iso(day),
    time,
    end_time: end(time),
    queue: i + 1,
    note: i === 5 ? 'ขอเข้าช้า 5 นาทีนะคะ ติดเรียน' : '',
    status,
    booked_at: new Date(day.getTime() - (10 - i) * 86400000).toISOString(),
    link: null,
    meet_url: `https://meet.google.com/abc-${'defghijk'.slice(i % 4, (i % 4) + 4)}-xyz`,
    meet_status: 'ready',
  }))
  // a couple more on the next days, so the calendar shows numbers under other days too
  for (const [k, i, time] of [[1, 8, '09:00'], [1, 9, '10:30'], [2, 8, '13:00']].slice(0, 2)) {
    bookings.push({
      email: mail(i), event_id: 'ev-central', date: iso(addDays(day, k)), time, end_time: end(time), queue: 1,
      note: '', status: 'waiting', booked_at: new Date().toISOString(), link: null, meet_url: 'https://meet.google.com/abc-mnop-xyz', meet_status: 'ready',
    })
  }

  const candidates = PEOPLE.map(([name, university, major], i) => ({
    email: mail(i),
    name,
    phone: `08${pad(10 + i)}${pad(23 + i)}${pad(45 + i)}${i}`.slice(0, 10),
    university,
    major,
    created_at: new Date(day.getTime() - (20 - i) * 86400000).toISOString(),
  }))

  const application = (i) => {
    const [fullname, institution, major] = PEOPLE[i]
    return {
      email: mail(i),
      data: {
        email: mail(i),
        positionType: 'ภาคกลาง',
        positionApplied: '',
        preferredProvince: 'กรุงเทพมหานคร',
        preferredProvince2: 'นนทบุรี',
        preferredProvince3: 'ปทุมธานี',
        fullname,
        nickname: ['ฝ้าย', 'ต้น', 'พิม', 'แพร', 'บอส', 'ภู', 'ชล', 'เมธ', 'ปุ๊ก', 'กิต'][i],
        gender: i % 2 ? 'ชาย' : 'หญิง',
        birthdate: '2005-03-14',
        age: 21,
        weight: '50',
        height: '162',
        shirtSize: 'M',
        nationalId: '1-1037-01234-56-7',
        nationality: 'ไทย',
        maritalStatus: 'โสด',
        military: '',
        militaryReason: '',
        currentAddress: 'แขวงลาดยาว เขตจตุจักร กรุงเทพมหานคร',
        phone: candidates[i].phone,
        lineId: 'demo.line',
        highestEducation: 'ปริญญาตรี',
        institution,
        studyYear: 'ปี 3',
        major,
        pdpa: true,
        submittedAt: Date.now() - 86400000 * 5,
      },
    }
  }

  return {
    signedIn: false,
    email: null, // the interviewer's own email and region: empty at first, so the set-up dialog shows
    region: '',
    events,
    bookings,
    candidates,
    applications: PEOPLE.map((_, i) => application(i)),
    reviews: [
      { email: mail(0), result: 'pass', reason: 'สื่อสารดี มีประสบการณ์ขายหน้าร้าน', reviewed_at: new Date(day.getTime() + 10 * 3600000).toISOString(), store_id: SHOP.id, stores: { name: SHOP.name, bu: SHOP.bu } },
    ],
  }
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')

function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600 * 24 * 30
  const email = `${MANAGER.username}@staff.internal`
  const user = {
    id: MANAGER.userId,
    aud: 'authenticated',
    role: 'authenticated',
    email,
    app_metadata: { provider: 'email' },
    user_metadata: {},
    created_at: new Date().toISOString(),
  }
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: MANAGER.userId, email, role: 'authenticated', aud: 'authenticated', exp })}.sig`
  return { access_token: token, token_type: 'bearer', expires_in: 86400 * 30, expires_at: exp, refresh_token: 'demo-refresh', user }
}

const json = (route, body, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) })

export async function installStaffMock(page, supabaseUrl, s) {
  await page.routeWebSocket(/realtime/, () => {})
  await page.route(`${supabaseUrl}/**`, async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const p = url.pathname
    const method = req.method()
    if (method === 'OPTIONS') {
      return route.fulfill({
        status: 200,
        headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PATCH,DELETE,PUT,OPTIONS' },
      })
    }
    if (p.startsWith('/auth/v1/token')) {
      s.signedIn = true
      return json(route, session())
    }
    if (p.startsWith('/auth/v1/user')) return json(route, session().user)
    if (p.startsWith('/auth/v1/logout')) {
      s.signedIn = false
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } })
    }
    if (p === '/rest/v1/rpc/set_my_profile') {
      s.email = req.postDataJSON().p_email
      s.region = req.postDataJSON().p_regions.join(', ')
      return json(route, true)
    }
    if (p.startsWith('/storage/v1/')) return json(route, {})

    const table = p.replace('/rest/v1/', '')
    if (method !== 'GET' && method !== 'HEAD') {
      // remember a status or a decision, so a later reload shows it
      const body = req.postDataJSON()
      const who = url.searchParams.get('email')?.replace(/^eq\./, '')
      if (table === 'bookings' && who) Object.assign(s.bookings.find((b) => b.email === who) ?? {}, body)
      if (table === 'reviews') {
        const r = Array.isArray(body) ? body[0] : body
        s.reviews = [...s.reviews.filter((x) => x.email !== r.email), { ...r, stores: r.store_id ? { name: SHOP.name, bu: SHOP.bu } : null }]
      }
      return json(route, [], 201)
    }

    const me = s.signedIn
    switch (table) {
      case 'events':
        return json(route, s.events)
      case 'slot_usage':
        return json(route, s.bookings.map((b) => ({ event_id: b.event_id, date: b.date, time: b.time, taken: 1 })))
      case 'staff':
        return json(route, me ? [{ user_id: MANAGER.userId, username: MANAGER.username, name: MANAGER.name, role: 'manager', title: MANAGER.title, region: s.region, email: s.email, created_at: new Date().toISOString() }] : [])
      case 'event_interviewers':
        return json(route, me && s.region ? [{ event_id: 'ev-central', staff_id: MANAGER.userId }] : [])
      case 'candidates':
        return json(route, me ? s.candidates : [])
      case 'bookings':
        return json(route, me ? s.bookings : [])
      case 'applications':
        return json(route, me ? s.applications : [])
      case 'reviews':
        return json(route, me ? s.reviews : [])
      case 'stores': {
        const id = url.searchParams.get('id')?.replace(/^eq\./, '')
        return json(route, id === SHOP.id ? [SHOP] : [])
      }
      default:
        return json(route, [])
    }
  })
}
