// Admin only: create, edit and delete HR / interviewer accounts (sign-ins need the secret key).
// Deployed with verify_jwt = false; the caller's session token is checked in code below.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { toBu } from '../_shared/bu.ts'

const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS')
const secret = secretKeys ? JSON.parse(secretKeys).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(Deno.env.get('SUPABASE_URL')!, secret, { auth: { persistSession: false, autoRefreshToken: false } })

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown) => new Response(JSON.stringify(body), { headers: { ...cors, 'Content-Type': 'application/json' } })

const USERNAME_RE = /^[a-z0-9._-]{2,30}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ROLES = ['admin', 'manager']
const staffEmail = (username: string) => `${username}@staff.internal`
const str = (v: unknown, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
/** Auth refuses passwords under 6 characters and staff may use 5: the database stores it (see set_staff_password) */
const setPassword = async (userId: string, password: string) => {
  const { data, error } = await admin.rpc('set_staff_password', { p_user_id: userId, p_password: password })
  if (error) console.error(error)
  return !error && data === true
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ ok: false, error: 'method' })

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: auth } = await admin.auth.getUser(token)
  if (!auth?.user) return reply({ ok: false, error: 'unauthorized' })
  const { data: me } = await admin.from('staff').select('user_id, username, role').eq('user_id', auth.user.id).maybeSingle()
  if (!me || me.role !== 'admin') return reply({ ok: false, error: 'forbidden' })

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return reply({ ok: false, error: 'invalid' })
  }
  const action = body.action
  const username = str(body.username, 30).toLowerCase()
  const password = typeof body.password === 'string' ? body.password : ''
  const name = str(body.name)
  const title = str(body.title)
  const role = typeof body.role === 'string' ? body.role : ''
  const region = str(body.region, 300) // several regions, separated by commas
  // the BU an interviewer works for; a page from before BUs does not send it, and then it stays as it is
  const bu = typeof body.bu === 'string' ? { bu: toBu(body.bu) } : {}
  // where interview invitations go; empty clears it
  const email = str(body.email, 120).toLowerCase()
  if (email && !EMAIL_RE.test(email)) return reply({ ok: false, error: 'invalid' })

  const countAdmins = async () => (await admin.from('staff').select('user_id', { count: 'exact', head: true }).eq('role', 'admin')).count ?? 0

  if (action === 'create') {
    if (!USERNAME_RE.test(username) || !name || !ROLES.includes(role) || password.length < 5 || password.length > 72) return reply({ ok: false, error: 'invalid' })
    const { data: taken } = await admin.from('staff').select('user_id').eq('username', username).maybeSingle()
    if (taken) return reply({ ok: false, error: 'exists' })
    const { data: created, error } = await admin.auth.admin.createUser({ email: staffEmail(username), password: crypto.randomUUID(), email_confirm: true, user_metadata: { name } })
    if (error || !created.user) return reply({ ok: false, error: /already|registered|exists/i.test(error?.message ?? '') ? 'exists' : 'failed' })
    const { error: rowError } = await admin.from('staff').insert({ user_id: created.user.id, username, name, role, title, region, ...bu, email: email || null })
    // the account starts with a random password; the real one needs the staff row to be there
    if (rowError || !(await setPassword(created.user.id, password))) {
      await admin.auth.admin.deleteUser(created.user.id)
      return reply({ ok: false, error: 'failed' })
    }
    return reply({ ok: true })
  }

  const { data: target } = await admin.from('staff').select('user_id, username, role').eq('username', username).maybeSingle()
  if (!target) return reply({ ok: false, error: 'missing' })

  if (action === 'update') {
    if (!name || !ROLES.includes(role) || (password && (password.length < 5 || password.length > 72))) return reply({ ok: false, error: 'invalid' })
    // the last admin (or yourself) cannot be demoted, or nobody could manage users any more
    if (target.role === 'admin' && role !== 'admin' && (target.user_id === me.user_id || (await countAdmins()) <= 1)) return reply({ ok: false, error: 'last_admin' })
    if (password && !(await setPassword(target.user_id, password))) return reply({ ok: false, error: 'failed' })
    const { error } = await admin.from('staff').update({ name, role, title, region, ...bu, email: email || null }).eq('user_id', target.user_id)
    return reply(error ? { ok: false, error: 'failed' } : { ok: true })
  }

  if (action === 'delete') {
    if (target.user_id === me.user_id) return reply({ ok: false, error: 'self' })
    if (target.role === 'admin' && (await countAdmins()) <= 1) return reply({ ok: false, error: 'last_admin' })
    const { error } = await admin.auth.admin.deleteUser(target.user_id) // the staff row goes with it
    return reply(error ? { ok: false, error: 'failed' } : { ok: true })
  }

  return reply({ ok: false, error: 'invalid' })
})
