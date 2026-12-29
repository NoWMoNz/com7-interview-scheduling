// Keeps one Google Calendar event (with a Meet room) per booking, through the Apps Script in apps-script/meet.gs.
// Called by the database (trigger + pg_net) after a booking is made, moved or cancelled, and every minute by pg_cron
// ("sweep") to retry whatever failed. Deployed with verify_jwt = false: the caller must send the shared x-hook-secret,
// which lives in Vault together with the Apps Script settings.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { mailable } from '../_shared/email.ts'

const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS')
const secret = secretKeys ? JSON.parse(secretKeys).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(Deno.env.get('SUPABASE_URL')!, secret, { auth: { persistSession: false, autoRefreshToken: false } })

type Config = { meet_hook_secret?: string; meet_script_secret?: string; meet_script_url?: string }
type ScriptReply = { ok: boolean; eventId?: string; meetUrl?: string; error?: string }

/** a room is tried this many times (the first try plus retries) before the booking is marked failed for HR to handle */
const MAX_ROOM_ATTEMPTS = 6
/** a deletion is tried this many times before it is left in meet_cleanup for a person to look at */
const MAX_CLEANUP_ATTEMPTS = 12
/** rooms or deletions handled per sweep, and how many run at once (Apps Script allows few parallel runs) */
const SWEEP_BATCH = 9
const SWEEP_PARALLEL = 3

/** reserved domains (RFC 2606 / 6761) */
const UNDELIVERABLE = /@(?:[^@]+\.)?(?:example\.(?:com|net|org)|example|test|invalid|localhost|local|internal)$/i

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** 'yyyy-m-d' + 'HH:MM' in Bangkok time → RFC 3339 */
const at = (key: string, hhmm: string) => {
  const [y, m, d] = key.split('-')
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T${hhmm}:00+07:00`
}

/** wait before the next try: 1, 1, 2, 4, 8, 16 … minutes, never more than 30 */
const waitMs = (attempts: number) => Math.min(2 ** Math.max(attempts - 1, 0), 30) * 60_000
const due = (attempts: number, attemptedAt: string | null) => !attemptedAt || Date.now() - Date.parse(attemptedAt) >= waitMs(attempts)

async function callScript(cfg: Config, payload: Record<string, unknown>): Promise<ScriptReply> {
  try {
    const res = await fetch(cfg.meet_script_url!, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, secret: cfg.meet_script_secret }),
      redirect: 'follow',
    })
    const text = await res.text()
    try {
      return JSON.parse(text)
    } catch {
      // Apps Script answers with an HTML page when it is over its quota or overloaded
      return { ok: false, error: `bad reply (${res.status}): ${text.slice(0, 200)}` }
    }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

type BookingRow = {
  email: string
  event_id: string
  date: string
  time: string
  end_time: string
  queue: number
  note: string
  meet_event_id: string | null
  meet_url: string | null
  meet_attempts: number
  booked_at: string
}

/** make, or move, the room of one booking; records the attempt and leaves the booking pending until it works */
async function sync(cfg: Config, email: string) {
  const { data: b, error: bookingError } = await admin
    .from('bookings')
    .select('email, event_id, date, time, end_time, queue, note, meet_event_id, meet_url, meet_attempts, booked_at')
    .eq('email', email)
    .maybeSingle<BookingRow>()
  if (bookingError) return { ok: false, error: `read: ${bookingError.message}` } // still pending: the sweep comes back to it
  if (!b) return { ok: true, skipped: 'no booking' }

  const attempts = (b.meet_attempts ?? 0) + 1
  const stamp = new Date().toISOString()
  await admin.from('bookings').update({ meet_attempts: attempts, meet_attempted_at: stamp }).eq('email', email)
  /** still trying until the last attempt, so the screens keep saying "being made" instead of flashing a failure */
  const status = (ok: boolean) => (ok ? 'ready' : attempts >= MAX_ROOM_ATTEMPTS ? 'failed' : 'pending')

  /** what came of this try, unless the booking was marked for another one meanwhile (a new time, a new email): that one is still to do */
  const settle = (ok: boolean) => admin.from('bookings').update({ meet_status: status(ok) }).eq('email', email).eq('meet_attempted_at', stamp)

  const reads = await Promise.all([
    admin.from('events').select('name').eq('id', b.event_id).maybeSingle(),
    admin.from('candidates').select('name, phone').eq('email', email).maybeSingle(),
    // the interviewers HR picked for this region: they are invited to its interviews too
    admin.from('event_interviewers').select('staff:staff_id(email)').eq('event_id', b.event_id),
    admin.from('applications').select('meet_email:data->>meetEmail').eq('email', email).maybeSingle(),
  ])
  // a failed read is not "nobody to invite": going on would send the invite without them and call it done
  const unread = reads.find((r) => r.error)
  if (unread) {
    await settle(false)
    return { ok: false, error: `read: ${unread.error!.message}` }
  }
  const [{ data: ev }, { data: c }, { data: ivs }, { data: app }] = reads
  // the address the candidate asked to be invited at, else the one they signed in with
  const invite = mailable((app as { meet_email?: string } | null)?.meet_email) || email
  const interviewerEmails = (ivs ?? [])
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((r: any) => (Array.isArray(r.staff) ? r.staff[0]?.email : r.staff?.email) as string | null | undefined)
    .filter((e): e is string => !!e)
  const code = `A${String(b.queue).padStart(2, '0')}`
  const payload = {
    title: `สัมภาษณ์ฝึกงาน ${ev?.name ?? ''} · ${c?.name ?? email} (คิว ${code})`,
    description: [
      `ผู้สมัคร: ${c?.name ?? '-'}`,
      `อีเมล: ${invite}`,
      c?.phone ? `โทร: ${c.phone}` : '',
      `ภาค: ${ev?.name ?? '-'} · คิว ${code}`,
      b.note ? `ข้อความถึง HR: ${b.note}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    start: at(b.date, b.time),
    end: at(b.date, b.end_time),
    // identifies this booking: if an earlier try already made the event but its answer was lost, the script reuses it
    // instead of making a second one (booked_at changes with every new booking, so a re-booking never matches an old event)
    key: `${email}|${b.booked_at}`,
    // sample and test addresses can never receive mail: inviting them would only bounce back to the calendar owner
    attendees: [...new Set([invite, ...interviewerEmails])].filter((e) => !UNDELIVERABLE.test(e)),
  }

  const reply = await callScript(cfg, b.meet_event_id ? { action: 'update', eventId: b.meet_event_id, ...payload } : { action: 'create', ...payload })
  const where = admin.from('bookings')

  if (!b.meet_event_id && reply.eventId) {
    // another call may have made a room for this booking first (or the booking was cancelled meanwhile): keep one, remove ours
    const { data: saved } = await where
      .update({ meet_event_id: reply.eventId, meet_url: reply.meetUrl || null })
      .eq('email', email)
      .is('meet_event_id', null)
      .select('email')
    if (saved?.length) await settle(reply.ok)
    else await removeRoom(cfg, reply.eventId)
    return reply
  }
  if (reply.eventId) {
    await where.update({ meet_event_id: reply.eventId, meet_url: reply.meetUrl || b.meet_url }).eq('email', email)
    await settle(reply.ok)
    return reply
  }
  await settle(false)
  return reply
}

/** delete a calendar event; while it fails, a row in meet_cleanup keeps it on the list to retry */
async function removeRoom(cfg: Config, eventId: string) {
  const reply = await callScript(cfg, { action: 'delete', eventId })
  if (reply.ok) {
    await admin.from('meet_cleanup').delete().eq('meet_event_id', eventId)
    return reply
  }
  const { data: row } = await admin.from('meet_cleanup').select('attempts').eq('meet_event_id', eventId).maybeSingle()
  await admin.from('meet_cleanup').upsert({
    meet_event_id: eventId,
    attempts: (row?.attempts ?? 0) + 1,
    attempted_at: new Date().toISOString(),
    last_error: String(reply.error ?? 'failed').slice(0, 300),
  })
  return reply
}

/** run jobs a few at a time */
async function inBatches<T>(items: T[], size: number, run: (item: T) => Promise<unknown>) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(run))
}

/** retry what failed: pending deletions first (they leave invites behind), then rooms whose turn has come */
async function sweep(cfg: Config) {
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)

  const { data: dels } = await admin
    .from('meet_cleanup')
    .select('meet_event_id, attempts, attempted_at')
    .lt('attempts', MAX_CLEANUP_ATTEMPTS)
    .limit(50)
  const delJobs = (dels ?? []).filter((d) => due(d.attempts, d.attempted_at)).slice(0, SWEEP_BATCH)
  await inBatches(delJobs, SWEEP_PARALLEL, (d) => removeRoom(cfg, d.meet_event_id))

  const { data: rows } = await admin
    .from('bookings')
    .select('email, date, meet_attempts, meet_attempted_at')
    .eq('meet_status', 'pending')
    .lt('meet_attempts', MAX_ROOM_ATTEMPTS)
    .limit(100)
  const roomJobs = (rows ?? [])
    // interviews that already happened are not worth a room; the attempt time is when it was last tried (or booked)
    .filter((r) => at(r.date, '00:00').slice(0, 10) >= today && due(r.meet_attempts, r.meet_attempted_at))
    .slice(0, SWEEP_BATCH)
  await inBatches(roomJobs, SWEEP_PARALLEL, (r) => sync(cfg, r.email))

  return { ok: true, deletions: delJobs.length, rooms: roomJobs.length }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405)
  const { data: cfg, error } = await admin.rpc('meet_config')
  if (error || !cfg) return json({ ok: false, error: 'config' }, 500)
  const config = cfg as Config
  if (!config.meet_hook_secret || req.headers.get('x-hook-secret') !== config.meet_hook_secret) return json({ ok: false, error: 'unauthorized' }, 401)
  if (!config.meet_script_url || !config.meet_script_secret) return json({ ok: false, error: 'not_configured' })

  let body: { op?: string; email?: string; meet_event_id?: string }
  try {
    body = await req.json()
  } catch {
    return json({ ok: false, error: 'invalid' }, 400)
  }

  if (body.op === 'delete' && body.meet_event_id) {
    return json(await removeRoom(config, body.meet_event_id))
  }
  if (body.op === 'upsert' && body.email) {
    const res = await sync(config, body.email)
    console.log(body.email, JSON.stringify(res))
    return json(res)
  }
  if (body.op === 'sweep') {
    const res = await sweep(config)
    if (res.deletions || res.rooms) console.log('sweep', JSON.stringify(res))
    return json(res)
  }
  return json({ ok: false, error: 'invalid' }, 400)
})
