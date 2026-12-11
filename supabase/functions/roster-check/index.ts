// Signed-in candidates: reads HR's applicant sheet for the caller's national ID and says which region they may book.
// Also records the answer in roster_status, which book_slot requires to be fresh, so the app calls this right before
// booking. Deployed with verify_jwt = true.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { lookupRoster, saveRosterStatus } from '../_shared/roster.ts'

const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS')
const secret = secretKeys ? JSON.parse(secretKeys).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(Deno.env.get('SUPABASE_URL')!, secret, { auth: { persistSession: false, autoRefreshToken: false } })

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown) => new Response(JSON.stringify(body), { headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: auth } = await admin.auth.getUser(token)
  const email = auth.user?.email?.toLowerCase()
  if (!email) return reply({ status: 'unauthorized' })

  const { data: me } = await admin.from('candidates').select('national_id').eq('email', email).maybeSingle()
  if (!me) return reply({ status: 'unauthorized' })
  if (!me.national_id) return reply({ status: 'no_id' })

  let roster
  try {
    roster = await lookupRoster(admin, me.national_id)
  } catch (e) {
    console.error(e)
    return reply({ status: 'unavailable' })
  }
  await saveRosterStatus(admin, email, roster)
  // not on the sheet yet = a new applicant who has not interviewed: no restriction, like a row HR has not filled in
  if (!roster.listed) return reply({ status: 'ok', region: '' })
  if (roster.failed) return reply({ status: 'failed' })
  return reply({ status: 'ok', region: roster.region })
})
