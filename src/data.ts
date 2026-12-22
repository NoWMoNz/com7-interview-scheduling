// ---------- Date helpers, formatters and small mock data (no backend) ----------

export const MONTHS_TH = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
]
export const MONTHS_SHORT_TH = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
]
export const WEEKDAYS_TH = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์']
export const WEEKDAYS_MIN_TH = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

export const dateKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`

export const formatLong = (d: Date) =>
  `วัน${WEEKDAYS_TH[d.getDay()]}ที่ ${d.getDate()} ${MONTHS_TH[d.getMonth()]} ${d.getFullYear() + 543}`
/** yyyy-mm-dd → '14 มี.ค. 2545' (Buddhist year); '' if not a date */
export function thaiDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return m ? `${Number(m[3])} ${MONTHS_SHORT_TH[Number(m[2]) - 1]} ${Number(m[1]) + 543}` : ''
}

export const formatShort = (d: Date) =>
  `${WEEKDAYS_MIN_TH[d.getDay()]}. ${d.getDate()} ${MONTHS_SHORT_TH[d.getMonth()]}`

// small string hash → deterministic "random" availability
export function hash(str: string) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h >>> 0)
}

/** read fresh every time: pages stay open past midnight */
export const today = () => startOfDay(new Date())

export type DayStatus = 'open' | 'full' | 'closed'

// ---- time slots (generated per event, see events.ts) ----
export type Slot = {
  time: string
  end: string
  queue: number
  /** no seats left */
  taken: boolean
  /** seats left in this slot */
  left: number
  period: 'morning' | 'afternoon'
}

export const queueCode = (slot: Slot) => `A${String(slot.queue).padStart(2, '0')}`

export function interviewDateTime(d: Date, time: string) {
  const [h, m] = time.split(':').map(Number)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, 0)
}

export const nameFromEmail = (email: string) => {
  if (email.toLowerCase() === 'nicha@comm7.co') return 'ณิชา'
  const local = email.split('@')[0].replace(/[._-]+/g, ' ').trim()
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : 'ผู้สมัคร'
}

export const UNIVERSITIES = [
  'จุฬาลงกรณ์มหาวิทยาลัย',
  'มหาวิทยาลัยธรรมศาสตร์',
  'มหาวิทยาลัยเกษตรศาสตร์',
  'มหาวิทยาลัยมหิดล',
  'มหาวิทยาลัยศิลปากร',
  'มหาวิทยาลัยเชียงใหม่',
  'มหาวิทยาลัยขอนแก่น',
  'สถาบันเทคโนโลยีพระจอมเกล้าเจ้าคุณทหารลาดกระบัง',
  'มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าธนบุรี',
  'มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ',
  'มหาวิทยาลัยกรุงเทพ',
  'มหาวิทยาลัยรังสิต',
]
