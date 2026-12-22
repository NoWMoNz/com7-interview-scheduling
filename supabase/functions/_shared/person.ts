// What of an applicant-sheet row pre-fills the sign-up form. Pure (no imports), so the app's tests can run it too.

/** one submission as typed into HR's form */
export type SheetPerson = {
  prefix: string
  first: string
  last: string
  nickname: string
  birth: string
  phone: string
  address: string
  level: string
  major: string
  school: string
  zones: string
  email: string
}

/** the same, in the app form's words */
export type Prefill = {
  name: string
  nickname: string
  gender: string
  birthdate: string // yyyy-mm-dd or ''
  address: string
  email: string
  highestEducation: string
  studyYear: string
  institution: string
  major: string
  /** free text; the app picks the provinces out of it */
  zones: string
}

/** digits only; a spreadsheet that dropped the leading 0 gets it back */
export function phoneDigits(s: string): string {
  const d = s.replace(/\D/g, '')
  return d.length === 9 && d[0] !== '0' ? `0${d}` : d
}

/** "05/03/2550" (พ.ศ. or ค.ศ., two or four digits) → "2007-03-05"; '' when unsure */
export function isoBirth(s: string): string {
  const m = /^\s*(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{4}|\d{2})\s*$/.exec(s)
  if (!m) return ''
  const day = Number(m[1])
  const month = Number(m[2])
  let year = Number(m[3])
  if (m[3].length === 2) year += 2500
  if (year > 2400) year -= 543
  const date = new Date(Date.UTC(year, month - 1, day))
  if (year < 1940 || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return ''
  return date.toISOString().slice(0, 10)
}

function education(level: string): Pick<Prefill, 'highestEducation' | 'studyYear'> {
  const vocational = /(ปวช|ปวส)\.?\s*([1-4])?/.exec(level)
  if (vocational) return { highestEducation: `${vocational[1]}.`, studyYear: vocational[2] ? `ปี ${vocational[2]}` : '' }
  return { highestEducation: level.includes('ปริญญาตรี') ? 'ปริญญาตรี' : '', studyYear: '' }
}

export function toPrefill(p: SheetPerson): Prefill {
  const email = p.email.trim().toLowerCase()
  return {
    name: `${p.first} ${p.last}`.trim(),
    nickname: p.nickname,
    gender: p.prefix === 'นาย' ? 'ชาย' : p.prefix === 'นางสาว' || p.prefix === 'นาง' ? 'หญิง' : '',
    birthdate: isoBirth(p.birth),
    address: p.address,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '',
    ...education(p.level),
    institution: p.school,
    major: p.major,
    zones: p.zones,
  }
}

/** the newest submission carrying this phone number (rows are in submission order) */
export function findByPhone(rows: SheetPerson[], phone: string): SheetPerson | undefined {
  const wanted = phoneDigits(phone)
  if (wanted.length !== 10) return undefined
  return [...rows].reverse().find((r) => phoneDigits(r.phone) === wanted)
}
