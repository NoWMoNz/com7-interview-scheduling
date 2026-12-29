// Staff only: HR's interview notes on one candidate, read from the applicant sheet for the decision panel. Interviewers
// get them only for people booked in a region they were picked for, the same people the database lets them see.
// Deployed with verify_jwt = true.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { findNotes } from '../_shared/roster.ts'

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
  if (!auth.user) return reply({ status: 'unauthorized' })
  const { data: me } = await admin.from('staff').select('role').eq('user_id', auth.user.id).maybeSingle()
  if (!me) return reply({ status: 'unauthorized' })

  const body = await req.json().catch(() => ({}))
  const email = String(body.email ?? '').toLowerCase()
  if (me.role !== 'admin') {
    const { data: booking } = await admin.from('bookings').select('event_id').eq('email', email).maybeSingle()
    if (!booking) return reply({ status: 'unauthorized' })
    const { data: mine } = await admin
      .from('event_interviewers')
      .select('event_id')
      .eq('event_id', booking.event_id)
      .eq('staff_id', auth.user.id)
      .maybeSingle()
    if (!mine) return reply({ status: 'unauthorized' })
  }
  const { data: who } = await admin.from('candidates').select('national_id').eq('email', email).maybeSingle()
  if (!who?.national_id) return reply({ status: 'ok', notes: null })
  try {
    return reply({ status: 'ok', notes: await findNotes(admin, who.national_id) })
  } catch (e) {
    console.error(e)
    return reply({ status: 'unavailable' })
  }
})
