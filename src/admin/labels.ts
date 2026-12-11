import { today } from '../data'
import { parseKey, type InterviewStatus, type Result, type Role } from '../store'

/** the regions an interviewer or an event can belong to (a free-text label, so others can still be typed) */
export const REGIONS = ['กรุงเทพมหานคร', 'ปริมณฑล', 'ภาคกลาง', 'ภาคเหนือ', 'ภาคตะวันออกเฉียงเหนือ', 'ภาคตะวันออก', 'ภาคตะวันตก', 'ภาคใต้']

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'แอดมิน HR',
  manager: 'ผู้สัมภาษณ์',
}

export const INTERVIEW_LABEL: Record<InterviewStatus, string> = {
  waiting: 'ยังไม่สัมภาษณ์',
  done: 'สัมภาษณ์แล้ว',
  noshow: 'ไม่เข้าร่วม',
}

export const RESULT_LABEL: Record<Result, string> = {
  pending: 'รอพิจารณา',
  pass: 'ผ่าน',
  fail: 'ไม่ผ่าน',
}

export const RESULTS: Result[] = ['pending', 'pass', 'fail']
export const INTERVIEW_STATUSES: InterviewStatus[] = ['waiting', 'done', 'noshow']

/** decisions that must say why: both pass and fail */
export const NEEDS_REASON: Result[] = ['pass', 'fail']

export const formatStamp = (t: number) =>
  new Date(t).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export const formatPhone = (p: string) => (p.length === 10 ? `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}` : p)

/** one letter for an avatar: skips a Thai prefix and keeps a leading vowel with its consonant */
export function initial(name: string) {
  const n = name.replace(/^(คุณ|นางสาว|นาง|นาย)\s*/, '').trim()
  return n.match(/^[เแโใไ]?[ก-ฮA-Za-z0-9]/)?.[0] ?? n.charAt(0)
}

/** nearest day from today that has interviews, else today */
export function firstBusyDay(keys: string[]) {
  const t = today().getTime()
  const days = keys.map(parseKey).filter((d) => d.getTime() >= t).sort((a, b) => a.getTime() - b.getTime())
  return days[0] ?? today()
}
