// ---------- Export candidates to a CSV file that Excel opens with Thai intact ----------

import { formatLong } from '../data'
import { applicationGroups, contactEmail, realEmail, type Application } from '../application'
import { placeLabel, type EventDef } from '../events'
import { buLabel } from '../../supabase/functions/_shared/bu'
import { parseKey, type Account, type Booking } from '../store'
import { cell } from './csvCell'
import { INTERVIEW_LABEL, RESULT_LABEL, formatStamp } from './labels'

type Row = { a: Account; b?: Booking }

/** one line per candidate: contact, interview, decision, then every answer of the application */
export function candidatesCsv(rows: Row[], events: EventDef[], applications: Application[]): string {
  const appOf = (email: string) => applications.find((x) => x.email.toLowerCase() === email.toLowerCase())
  // the application's labels, taken from the first one there is (all applications share the same layout)
  const sample = applications[0]
  const appHeads = sample ? applicationGroups(sample).flatMap((g) => g.rows.map(([k]) => `${g.title}: ${k}`)) : []

  const head = ['ชื่อ-นามสกุล', 'อีเมล', 'เบอร์โทร', 'มหาวิทยาลัย', 'สาขา', 'ภาค (อีเวนต์)', 'BU (อีเวนต์)', 'วันสัมภาษณ์', 'เวลา', 'คิว', 'สถานะสัมภาษณ์', 'ผลพิจารณา', 'เหตุผล', 'บันทึกผลเมื่อ', 'ID ร้าน', 'ชื่อร้าน', 'BU ร้าน', ...appHeads]

  const lines = rows.map(({ a, b }) => {
    const ev = b && events.find((e) => e.id === b.eventId)
    const app = appOf(a.email)
    const answers = app ? applicationGroups(app, placeLabel(ev, a.sheet)).flatMap((g) => g.rows.map(([, v]) => (v === '—' ? '' : v))) : appHeads.map(() => '')
    return [
      a.name,
      app ? contactEmail(app) : realEmail(a.email),
      a.phone,
      a.university,
      a.major,
      ev?.name ?? '',
      ev ? buLabel(ev.bu) : '',
      b ? formatLong(parseKey(b.date)) : '',
      b ? `${b.time}–${b.end}` : '',
      b ? `A${String(b.queue).padStart(2, '0')}` : '',
      b ? INTERVIEW_LABEL[b.status] : 'ยังไม่จองคิว',
      RESULT_LABEL[a.result ?? 'pending'],
      a.reason ?? '',
      a.reviewedAt ? formatStamp(a.reviewedAt) : '',
      a.store?.id ?? '',
      a.store?.name ?? '',
      a.store?.bu ?? '',
      ...answers,
    ]
  })

  return [head, ...lines].map((r) => r.map((v) => cell(String(v ?? ''))).join(',')).join('\r\n')
}

/** hands the text to the browser as a download; the BOM tells Excel it is UTF-8 */
export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(['﻿', text], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
