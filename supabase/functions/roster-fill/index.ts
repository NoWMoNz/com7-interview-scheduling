// Public: what the sign-up form can pre-fill from HR's applicant sheet. It answers with personal data, so the caller
// must give the national ID together with the phone number written on that sheet row, and wrong tries are limited.
// "Not on the sheet" and "wrong phone" look the same from outside. Deployed with verify_jwt = false.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { toPrefill } from '../_shared/person.ts'
import { digits, findPerson } from '../_shared/roster.ts'

const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS')
const secret = secretKeys ? JSON.parse(secretKeys).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(Deno.env.get('SUPABASE_URL')!, secret, { auth: { persistSession: false, autoRefreshToken: false } })

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown) => new Response(JSON.stringify(body), { headers: { ...cors, 'Content-Type': 'application/json' } })

/** wrong tries allowed in an hour: for one national ID, and from one network (a school lab shares one) */
const PER_ID = 5
const PER_NETWORK = 60

async function hash(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${secret}:${value}`))
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** notes this try first, then counts, so requests sent all at once cannot slip past the limit; null = over it */
async function countTry(idKey: string, netKey: string): Promise<number[] | null> {
  const since = new Date(Date.now() - 60 * 60_000).toISOString()
  await admin.from('roster_fill_attempts').delete().lt('at', since)
  const { data, error } = await admin.from('roster_fill_attempts').insert([{ key: idKey }, { key: netKey }]).select('id')
  if (error) throw error
  const count = async (key: string) => {
    const res = await admin.from('roster_fill_attempts').select('id', { count: 'exact', head: true }).eq('key', key).gte('at', since)
    if (res.error) throw res.error
    return res.count ?? 0
  }
  const [byId, byNet] = await Promise.all([count(idKey), count(netKey)])
  if (byId <= PER_ID && byNet <= PER_NETWORK) return data.map((r) => r.id as number)
  // a refused try is not a try: otherwise typing on would keep the lock alive
  await admin.from('roster_fill_attempts').delete().in('id', data.map((r) => r.id))
  return null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ found: false })

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return reply({ found: false })
  }
  const nationalId = digits(String(body.nationalId ?? '').slice(0, 40))
  const phone = digits(String(body.phone ?? '').slice(0, 40))
  if (nationalId.length !== 13 || phone.length !== 10) return reply({ found: false })

  const network = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
  try {
    const tried = await countTry(await hash(`id:${nationalId}`), await hash(`net:${network}`))
    if (!tried) return reply({ found: false, limited: true })
    const person = await findPerson(admin, nationalId, phone)
    if (!person) return reply({ found: false })
    // the right answer does not count against anyone
    await admin.from('roster_fill_attempts').delete().in('id', tried)
    return reply({ found: true, person: toPrefill(person) })
  } catch (e) {
    console.error(e)
    return reply({ found: false, unavailable: true })
  }
})
