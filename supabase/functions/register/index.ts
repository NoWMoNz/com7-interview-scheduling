// Public: creates a candidate's sign-in (already confirmed, so no email is sent) and their profile row.
// Deployed with verify_jwt = false.
import { createClient } from 'npm:@supabase/supabase-js@2'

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
  if (!EMAIL_RE.test(email) || !name || password.length < 6 || password.length > 72) return reply({ ok: false, error: 'invalid' })

  const { data: existing } = await admin.from('candidates').select('email, user_id').eq('email', email).maybeSingle()
  if (existing?.user_id) return reply({ ok: false, error: 'exists' })

  const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name } })
  if (error || !created.user) {
    const exists = /already|registered|exists/i.test(error?.message ?? '')
    return reply({ ok: false, error: exists ? 'exists' : 'failed' })
  }

  const row = { email, user_id: created.user.id, name, phone, university, major }
  const { error: rowError } = existing
    ? await admin.from('candidates').update(row).eq('email', email)
    : await admin.from('candidates').insert(row)
  if (rowError) {
    await admin.auth.admin.deleteUser(created.user.id)
    return reply({ ok: false, error: 'failed' })
  }
  return reply({ ok: true })
})
