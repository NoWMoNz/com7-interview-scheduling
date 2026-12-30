// HR's applicant sheet (Google Sheets), read live as CSV: HR keeps updating it, so nothing is copied into the database.
// The link lives in public.app_settings (key roster_csv_url), not in the code.
// Columns are found by their header, so HR can add or move columns:
//   เลขที่บัตรประชาชน… → who the person is · ภูมิภาคที่ฝึกงาน → the only region they may book · ผลสัมภาษณ์ → only a pass may book
//   เหมาะสมร้าน (iCare, BaNANA, Studio7, HQ) → the only BU they may book; HQ or blank = they choose
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { buOfSheet, type BuOrAny } from './bu.ts'
import { findByPhone, pickRow, screening, type HrNotes, type SheetPerson } from './person.ts'

export type RosterEntry = { listed: true; region: string; bu: BuOrAny; result: string } | { listed: false }

type Row = { region: string; unit: string; result: string; notes: HrNotes }

const CACHE_MS = 60_000
type Sheet = { rows: Map<string, Row>; people: Map<string, SheetPerson[]> }
let cache: ({ at: number } & Sheet) | null = null

export const digits = (s: string) => s.replace(/\D/g, '')
const clean = (s: string) => s.replace(/[\u200B-\u200D\uFEFF]/g, '').trim()

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n') {
      row.push(field.replace(/\r$/, ''))
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

async function load(admin: SupabaseClient): Promise<Sheet> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache
  const { data: setting } = await admin.from('app_settings').select('value').eq('key', 'roster_csv_url').maybeSingle()
  if (!setting?.value) throw new Error('roster_csv_url is not set')
  const res = await fetch(setting.value, { redirect: 'follow' })
  if (!res.ok) throw new Error(`sheet ${res.status}`)
  const [head, ...body] = parseCsv(await res.text())
  const h = (head ?? []).map(clean)
  const idCol = h.findIndex((c) => c.includes('บัตรประชาชน'))
  const regionCol = h.indexOf('ภูมิภาคที่ฝึกงาน')
  const resultCol = h.indexOf('ผลสัมภาษณ์')
  const unitCol = h.indexOf('เหมาะสมร้าน')
  if (idCol < 0 || regionCol < 0 || resultCol < 0 || unitCol < 0) throw new Error('sheet columns missing')

  // for pre-filling the sign-up form; a column HR renames just stays empty there, the gate above keeps working
  const col = (match: (header: string) => boolean) => h.findIndex(match)
  const cols: Record<keyof SheetPerson, number> = {
    prefix: col((c) => c === 'คำนำหน้า'),
    first: col((c) => c === 'ชื่อจริง'),
    last: col((c) => c === 'นามสกุล'),
    nickname: col((c) => c === 'ชื่อเล่น'),
    birth: col((c) => c.includes('ที่เกิด')),
    phone: col((c) => c.includes('เบอร์ติดต่อ')),
    address: col((c) => c.startsWith('ที่อยู่ตามหน้าบัตร')),
    level: col((c) => c === 'ระดับชั้น'),
    major: col((c) => c === 'สาขาวิชา'),
    school: col((c) => c === 'ชื่อสถานศึกษา'),
    zones: col((c) => c.startsWith('โซนพื้นที่')),
    email: col((c) => c === 'ที่อยู่อีเมล'),
  }

  // HR's own interview notes; like the pre-fill columns, a renamed one is just left out
  const noteCols: Record<Exclude<keyof HrNotes, 'result'>, number> = {
    score: col((c) => c === 'คะแนนสรุป'),
    ta: col((c) => c === 'TA สัมภาษณ์'),
    personality: col((c) => c === 'บุคลิก'),
    fit: col((c) => c === 'เหมาะสมร้าน'),
    detail: col((c) => c === 'รายละเอียดสัมภาษณ์เพิ่มเติม'),
  }

  const submitted = new Map<string, Row[]>()
  const people = new Map<string, SheetPerson[]>()
  for (const r of body) {
    const id = digits(r[idCol] ?? '')
    if (!id) continue
    const person = Object.fromEntries(Object.entries(cols).map(([k, i]) => [k, clean(r[i] ?? '')])) as SheetPerson
    people.set(id, [...(people.get(id) ?? []), person])
    const result = clean(r[resultCol] ?? '')
    const notes = { result, ...Object.fromEntries(Object.entries(noteCols).map(([k, i]) => [k, clean(r[i] ?? '')])) } as HrNotes
    submitted.set(id, [...(submitted.get(id) ?? []), { region: clean(r[regionCol] ?? ''), unit: clean(r[unitCol] ?? ''), result, notes }])
  }
  const rows = new Map([...submitted].map(([id, all]) => [id, pickRow(all)]))
  cache = { at: Date.now(), rows, people }
  return cache
}

/** throws when the sheet cannot be read */
export async function lookupRoster(admin: SupabaseClient, nationalId: string): Promise<RosterEntry> {
  const row = (await load(admin)).rows.get(digits(nationalId))
  if (!row) return { listed: false }
  return { listed: true, region: row.region, bu: buOfSheet(row.unit), result: row.result }
}

/** HR's interview notes on this ID, null when the sheet does not have it; throws when the sheet cannot be read */
export async function findNotes(admin: SupabaseClient, nationalId: string): Promise<HrNotes | null> {
  return (await load(admin)).rows.get(digits(nationalId))?.notes ?? null
}

/** that person's own sheet answers (and every phone they gave), only when this phone is on one; throws when the sheet cannot be read */
export async function findPerson(admin: SupabaseClient, nationalId: string, phone: string) {
  const all = (await load(admin)).people.get(digits(nationalId)) ?? []
  const person = findByPhone(all, phone)
  return person ? { person, phones: all.map((p) => p.phone) } : null
}

/** remember what the sheet said, so book_slot can trust it for the next few minutes; throws when it could not be saved */
export async function saveRosterStatus(admin: SupabaseClient, email: string, entry: RosterEntry) {
  const result = entry.listed ? screening(entry.result) : 'waiting'
  const { error } = await admin.from('roster_status').upsert({
    email,
    listed: entry.listed,
    failed: result === 'failed',
    passed: result === 'pass',
    region: entry.listed ? entry.region : '',
    bu: entry.listed ? entry.bu : '',
    checked_at: new Date().toISOString(),
  })
  if (error) throw error
}
