// HR's applicant sheet (Google Sheets), read live as CSV: HR keeps updating it, so nothing is copied into the database.
// The link lives in public.app_settings (key roster_csv_url), not in the code.
// Columns are found by their header, so HR can add or move columns:
//   เลขที่บัตรประชาชน… → who the person is · ภูมิภาคที่ฝึกงาน → the only region they may book · ผลสัมภาษณ์ → ไม่ผ่าน blocks them
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

export type RosterEntry = { listed: true; failed: boolean; region: string } | { listed: false }

type Row = { region: string; result: string }

const CACHE_MS = 60_000
let cache: { at: number; rows: Map<string, Row> } | null = null

export const digits = (s: string) => s.replace(/\D/g, '')
const clean = (s: string) => s.replace(/[​-‍﻿]/g, '').trim()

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

async function load(admin: SupabaseClient): Promise<Map<string, Row>> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.rows
  const { data: setting } = await admin.from('app_settings').select('value').eq('key', 'roster_csv_url').maybeSingle()
  if (!setting?.value) throw new Error('roster_csv_url is not set')
  const res = await fetch(setting.value, { redirect: 'follow' })
  if (!res.ok) throw new Error(`sheet ${res.status}`)
  const [head, ...body] = parseCsv(await res.text())
  const h = (head ?? []).map(clean)
  const idCol = h.findIndex((c) => c.includes('บัตรประชาชน'))
  const regionCol = h.indexOf('ภูมิภาคที่ฝึกงาน')
  const resultCol = h.indexOf('ผลสัมภาษณ์')
  if (idCol < 0 || regionCol < 0 || resultCol < 0) throw new Error('sheet columns missing')

  const rows = new Map<string, Row>()
  for (const r of body) {
    const id = digits(r[idCol] ?? '')
    if (!id) continue
    const row = { region: clean(r[regionCol] ?? ''), result: clean(r[resultCol] ?? '') }
    // someone who filled the form twice: the newest row HR has worked on wins (rows are in submission order)
    const had = rows.get(id)
    if (!had || row.region || row.result || (!had.region && !had.result)) rows.set(id, row)
  }
  cache = { at: Date.now(), rows }
  return rows
}

/** throws when the sheet cannot be read */
export async function lookupRoster(admin: SupabaseClient, nationalId: string): Promise<RosterEntry> {
  const row = (await load(admin)).get(digits(nationalId))
  if (!row) return { listed: false }
  return { listed: true, failed: row.result.includes('ไม่ผ่าน'), region: row.region }
}

/** remember what the sheet said, so book_slot can trust it for the next few minutes */
export async function saveRosterStatus(admin: SupabaseClient, email: string, entry: RosterEntry) {
  const row = entry.listed
    ? { email, listed: true, failed: entry.failed, region: entry.region, checked_at: new Date().toISOString() }
    : { email, listed: false, failed: false, region: '', checked_at: new Date().toISOString() }
  await admin.from('roster_status').upsert(row)
}
