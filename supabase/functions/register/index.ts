// Public: checks the national ID against HR's applicant sheet, then creates a candidate's sign-in (already confirmed, so no email is sent) and their profile row.
// Deployed with verify_jwt = false.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { digits, lookupRoster, saveRosterStatus } from '../_shared/roster.ts'

const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS')
const secret = secretKeys ? JSON.parse(secretKeys).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(Deno.env.get('SUPABASE_URL')!, secret, { auth: { persistSession: false, autoRefreshToken: false } })

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown) => new Response(JSON.stringify(body), { headers: { ...cors, 'Content-Type': 'application/json' } })

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ ok: false, error: 'method' })

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return reply({ ok: false, error: 'invalid' })
  }
  const email = str(body.email).toLowerCase()
  const password = typeof body.password === 'string' ? body.password : ''
  const name = str(body.name)
  const phone = str(body.phone, 20)
  const university = str(body.university)
  const major = str(body.major)
  const nationalId = digits(str(body.nationalId, 40))
  if (!EMAIL_RE.test(email) || !name || password.length < 6 || password.length > 72 || nationalId.length !== 13)
    return reply({ ok: false, error: 'invalid' })

  // one account per person, and only people on the sheet who did not fail the interview
  const { data: taken } = await admin.from('candidates').select('email').eq('national_id', nationalId).neq('email', email).maybeSingle()
  if (taken) return reply({ ok: false, error: 'id_taken' })
  let roster
  try {
    roster = await lookupRoster(admin, nationalId)
  } catch (e) {
    console.error(e)
    return reply({ ok: false, error: 'unavailable' })
  }
  if (!roster.listed) return reply({ ok: false, error: 'not_listed' })
  if (roster.failed) return reply({ ok: false, error: 'interview_failed' })

  const { data: existing } = await admin.from('candidates').select('email, user_id').eq('email', email).maybeSingle()
  if (existing?.user_id) return reply({ ok: false, error: 'exists' })
  // the form asks first (before the long application), then again for real when it is sent
  if (body.checkOnly === true) return reply({ ok: true })

  const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } })
  if (error || !created.user) {
    const exists = /already|registered|exists/i.test(error?.message ?? '')
    return reply({ ok: false, error: exists ? 'exists' : 'failed' })
  }

  const row = { email, user_id: created.user.id, name, phone, university, major, national_id: nationalId }
  const { error: rowError } = existing
    ? await admin.from('candidates').update(row).eq('email', email)
    : await admin.from('candidates').insert(row)
  if (rowError) {
    await admin.auth.admin.deleteUser(created.user.id)
    return reply({ ok: false, error: 'failed' })
  }
  await saveRosterStatus(admin, email, roster)
  return reply({ ok: true })
})
