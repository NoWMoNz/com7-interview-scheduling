// Public: the way into the site. National ID + the phone number on HR's sheet; announces HR's result and signs in
// someone HR passed (see _shared/enter.ts). No email is sent and there is no password. Deployed with verify_jwt = false.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { enter, type CandidateFound, type EnterDeps } from '../_shared/enter.ts'
import { countTry, forgetTry, networkOf } from '../_shared/limit.ts'
import { toPrefill } from '../_shared/person.ts'
import { findNotes, findPerson, lookupRoster, saveRosterStatus } from '../_shared/roster.ts'

const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS')
const secret = secretKeys ? JSON.parse(secretKeys).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(Deno.env.get('SUPABASE_URL')!, secret, { auth: { persistSession: false, autoRefreshToken: false } })

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown) => new Response(JSON.stringify(body), { headers: { ...cors, 'Content-Type': 'application/json' } })

/** a failed read must not look like "nothing there": that could make a second account for someone */
function must<T>({ data, error }: { data: T; error: unknown }): T {
  if (error) throw error
  return data
}

const COLUMNS = 'email, user_id, phone, national_id'
type Found = { email: string; user_id: string | null; phone: string | null; national_id: string | null }
const toFound = (row: Found | null): CandidateFound | null =>
  row && { email: row.email, userId: row.user_id, phone: row.phone ?? '', nationalId: row.national_id }

async function alias(nationalId: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${secret}:alias:${nationalId}`))
  const hex = [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `c-${hex.slice(0, 24)}@candidate.internal`
}

function deps(network: string): EnterDeps {
  return {
    countTry: (id) => countTry(admin, secret, id, network),
    forgetTry: (tried) => forgetTry(admin, tried),
    find: async (id, phone) => {
      const found = await findPerson(admin, id, phone)
      const entry = found && (await lookupRoster(admin, id))
      if (!found || !entry || !entry.listed) return null
      return { ...found, entry, ta: (await findNotes(admin, id))?.ta ?? '' }
    },
    onSheet: async (id) => (await lookupRoster(admin, id)).listed,
    candidate: async (id) => toFound(must(await admin.from('candidates').select(COLUMNS).eq('national_id', id).maybeSingle())),
    candidateByEmail: async (email) => toFound(must(await admin.from('candidates').select(COLUMNS).eq('email', email).maybeSingle())),
    hasBooking: async (email) => !!must(await admin.from('bookings').select('email').eq('email', email).maybeSingle()),
    account: async (userId) => {
      const { data } = await admin.auth.admin.getUserById(userId)
      return data.user?.email ? { email: data.user.email, ours: data.user.app_metadata?.via === 'enter' } : null
    },
    isStaff: async (userId) => !!must(await admin.from('staff').select('user_id').eq('user_id', userId).maybeSingle()),
    createUser: async (email, name) => {
      const { data, error } = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { name },
        app_metadata: { via: 'enter' }, // unlike user_metadata, the account itself cannot change this
      })
      if (error && !/already|registered|exists/i.test(error.message)) throw error
      return data.user?.id ?? null
    },
    deleteUser: async (userId) => void (await admin.auth.admin.deleteUser(userId)),
    saveCandidate: async (row, existing) => {
      const { error } = existing
        ? await admin.from('candidates').update(row).eq('email', row.email)
        : await admin.from('candidates').insert(row)
      return !error
    },
    setNationalId: async (email, nationalId) => {
      const { error } = await admin.from('candidates').update({ national_id: nationalId }).eq('email', email)
      if (error) throw error
    },
    saveStatus: (email, entry) => saveRosterStatus(admin, email, entry),
    token: async (email) => {
      const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
      if (error) throw error
      return data.properties.hashed_token
    },
    alias,
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ status: 'not_found' })
  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return reply({ status: 'not_found' })
  }
  const nationalId = String(body.nationalId ?? '').slice(0, 40)
  const phone = String(body.phone ?? '').slice(0, 40)
  const network = networkOf(req)
  try {
    const answer = await enter(deps(network), nationalId, phone, network)
    if (answer.status !== 'in') return reply(answer)
    const { person, ...rest } = answer
    return reply({ ...rest, person: toPrefill(person) })
  } catch (e) {
    console.error(e)
    return reply({ status: 'unavailable' })
  }
})
