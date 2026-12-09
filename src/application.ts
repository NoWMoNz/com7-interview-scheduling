// ---------- The application a candidate fills in after choosing a slot ----------
// Pure data + validation (no storage, no React) so it can be unit-tested.

import { thaiDate } from './data'

export type Group = 'job' | 'personal' | 'education' | 'experience' | 'resume'
export const GROUPS: Group[] = ['job', 'personal', 'education', 'experience', 'resume']
export const GROUP_LABEL: Record<Group, string> = {
  job: 'งานที่สมัคร',
  personal: 'ข้อมูลส่วนตัว',
  education: 'การศึกษา',
  experience: 'ประสบการณ์',
  resume: 'เรซูเม่',
}

export const GENDERS = ['ชาย', 'หญิง', 'ไม่ระบุเพศ']
export const MARITAL = ['โสด', 'สมรส', 'หม้าย', 'หย่าร้าง', 'แยกกันอยู่']
export const MILITARY = ['ผ่านการเกณฑ์ทหารแล้ว', 'ได้รับการยกเว้น', 'ยังไม่ได้เกณฑ์']
export const EXEMPT = 'ได้รับการยกเว้น'
export const EDUCATION = ['มัธยมศึกษาตอนต้น', 'มัธยมศึกษาตอนปลาย', 'ปวช.', 'ปวส.', 'ปริญญาตรี', 'สูงกว่าปริญญาตรี']

export const RESUME_MAX = 5 * 1024 * 1024

export type Application = {
  email: string
  // job
  /** the region (event name) applied to */
  positionType: string
  /** no longer asked: events are regions now; kept so older saved applications still read */
  positionApplied: string
  /** up to three provinces the candidate can work in, first choice first (the first is required) */
  preferredProvince: string
  preferredProvince2: string
  preferredProvince3: string
  expectedSalary: string
  availableStartDate: string // yyyy-mm-dd
  // personal
  fullname: string
  nickname: string
  gender: string
  birthdate: string // yyyy-mm-dd
  age: number | null
  weight: string
  height: string
  nationalId: string
  nationality: string
  maritalStatus: string
  military: string
  militaryReason: string
  currentAddress: string
  phone: string
  lineId: string
  // education
  highestEducation: string
  institution: string
  faculty: string
  major: string
  // experience
  workLocation: string
  workPeriod: string
  workPosition: string
  workDescription: string
  saleExperience: string
  // resume
  pdpa: boolean
  resume?: { name: string; size: number }
  submittedAt?: number
}

type Init = {
  name: string
  phone: string
  email: string
  university: string
  major: string
  positionType: string
  positionApplied: string
}

export const emptyApplication = (i: Init): Application => ({
  email: i.email,
  positionType: i.positionType,
  positionApplied: i.positionApplied,
  preferredProvince: '',
  preferredProvince2: '',
  preferredProvince3: '',
  expectedSalary: '',
  availableStartDate: '',
  fullname: i.name,
  nickname: '',
  gender: '',
  birthdate: '',
  age: null,
  weight: '',
  height: '',
  nationalId: '',
  nationality: '',
  maritalStatus: '',
  military: '',
  militaryReason: '',
  currentAddress: '',
  phone: i.phone,
  lineId: '',
  highestEducation: '',
  institution: i.university,
  faculty: '',
  major: i.major,
  workLocation: '',
  workPeriod: '',
  workPosition: '',
  workDescription: '',
  saleExperience: '',
  pdpa: false,
})

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function ageFromBirth(birth: string, now: Date = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth)
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  if (birth > iso(now)) return null
  let age = now.getFullYear() - y
  if (now.getMonth() + 1 < mo || (now.getMonth() + 1 === mo && now.getDate() < d)) age--
  return age
}

const REQUIRED = 'กรุณากรอกข้อมูล'
const blank = (v: string) => !v.trim()
const num = (v: string) => (v.trim() === '' ? NaN : Number(v))

export function validateGroup(group: Group, a: Application, today: Date = new Date()): Record<string, string> {
  const e: Record<string, string> = {}
  const need = (keys: (keyof Application)[]) => {
    for (const k of keys) if (typeof a[k] === 'string' && blank(a[k] as string)) e[k] = REQUIRED
  }
  const range = (k: 'weight' | 'height' | 'expectedSalary' | 'saleExperience', min: number, max: number, msg: string) => {
    if (e[k]) return
    const n = num(a[k])
    if (!Number.isFinite(n) || n < min || n > max) e[k] = msg
  }

  if (group === 'job') {
    need(['preferredProvince', 'expectedSalary', 'availableStartDate'])
    const picked = [a.preferredProvince, a.preferredProvince2, a.preferredProvince3]
    picked.forEach((v, i) => {
      if (i > 0 && v && picked.slice(0, i).includes(v)) e[i === 1 ? 'preferredProvince2' : 'preferredProvince3'] = 'เลือกจังหวัดนี้ไปแล้ว'
    })
    range('expectedSalary', 0, Infinity, 'เงินเดือนต้องไม่ติดลบ')
    if (!e.availableStartDate && a.availableStartDate < iso(today)) e.availableStartDate = 'เลือกวันนี้หรือหลังจากนี้'
  }
  if (group === 'personal') {
    need(['fullname', 'nickname', 'gender', 'birthdate', 'weight', 'height', 'nationalId', 'nationality', 'maritalStatus', 'military', 'currentAddress', 'phone', 'lineId'])
    if (!e.birthdate && ageFromBirth(a.birthdate, today) === null) e.birthdate = 'วันเกิดไม่ถูกต้อง'
    range('weight', 20, 300, 'น้ำหนักต้องอยู่ระหว่าง 20–300 กก.')
    range('height', 100, 250, 'ส่วนสูงต้องอยู่ระหว่าง 100–250 ซม.')
    if (!e.nationalId && !/^\d{13}$/.test(a.nationalId.trim())) e.nationalId = 'เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก'
    if (!e.phone && !/^0\d{9}$/.test(a.phone.replace(/[\s-]/g, ''))) e.phone = 'เบอร์โทรต้องเป็นตัวเลข 10 หลัก'
    if (a.military === EXEMPT && blank(a.militaryReason)) e.militaryReason = REQUIRED
  }
  if (group === 'education') need(['highestEducation', 'institution', 'faculty', 'major'])
  if (group === 'experience') {
    need(['workLocation', 'workPeriod', 'workPosition', 'workDescription', 'saleExperience'])
    range('saleExperience', 0, 80, 'ประสบการณ์ต้องไม่ติดลบ')
  }
  if (group === 'resume' && !a.pdpa) e.pdpa = 'กรุณายอมรับ PDPA ก่อนส่ง'
  return e
}

export function checkResume(f: { type: string; size: number; name: string }): string | null {
  const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
  if (!isPdf) return 'รับเฉพาะไฟล์ PDF'
  if (f.size > RESUME_MAX) return 'ไฟล์ต้องมีขนาดไม่เกิน 5MB'
  return null
}

/** the answers laid out as labelled rows, for the HR drawer and the print sheet */
export function applicationGroups(a: Application): { title: string; rows: [string, string][] }[] {
  const dash = (s: string | number | null | undefined) => (s === null || s === undefined || s === '' ? '—' : String(s))
  return [
    {
      title: GROUP_LABEL.job,
      rows: [
        ['ภาค', dash(a.positionType)],
        ['จังหวัดที่สะดวกปฏิบัติงาน', dash([a.preferredProvince, a.preferredProvince2, a.preferredProvince3].filter(Boolean).map((v, i) => `${i + 1}. ${v}`).join(' · '))],
        ['เงินเดือนที่คาดหวัง', a.expectedSalary ? `${Number(a.expectedSalary).toLocaleString('th-TH')} บาท` : '—'],
        ['เริ่มงานได้', dash(thaiDate(a.availableStartDate))],
      ],
    },
    {
      title: GROUP_LABEL.personal,
      rows: [
        ['ชื่อ-นามสกุล', dash(a.fullname)],
        ['ชื่อเล่น', dash(a.nickname)],
        ['เพศ', dash(a.gender)],
        ['วันเกิด / อายุ', a.birthdate ? `${thaiDate(a.birthdate)}${a.age === null ? '' : ` · ${a.age} ปี`}` : '—'],
        ['น้ำหนัก / ส่วนสูง', `${dash(a.weight)} กก. / ${dash(a.height)} ซม.`],
        ['เลขบัตรประชาชน', dash(a.nationalId)],
        ['สัญชาติ', dash(a.nationality)],
        ['สถานภาพ', dash(a.maritalStatus)],
        ['สถานะทางทหาร', a.military === EXEMPT && a.militaryReason ? `${a.military} เนื่องจาก ${a.militaryReason}` : dash(a.military)],
        ['ที่อยู่ปัจจุบัน', dash(a.currentAddress)],
        ['เบอร์โทร', dash(a.phone)],
        ['อีเมล', dash(a.email)],
        ['Line ID', dash(a.lineId)],
      ],
    },
    {
      title: GROUP_LABEL.education,
      rows: [
        ['ระดับสูงสุด', dash(a.highestEducation)],
        ['สถาบัน', dash(a.institution)],
        ['คณะ', dash(a.faculty)],
        ['สาขาวิชา', dash(a.major)],
      ],
    },
    {
      title: GROUP_LABEL.experience,
      rows: [
        ['สถานที่ทำงาน', dash(a.workLocation)],
        ['ระยะเวลา', dash(a.workPeriod)],
        ['ตำแหน่ง', dash(a.workPosition)],
        ['รายละเอียดงาน', dash(a.workDescription)],
        ['ประสบการณ์ด้านการขาย', a.saleExperience === '' ? '—' : `${a.saleExperience} ปี`],
      ],
    },
  ]
}
