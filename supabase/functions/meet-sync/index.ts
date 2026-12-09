// Keeps one Google Calendar event (with a Meet room) per booking, through the Apps Script in apps-script/meet.gs.
// Called by the database (trigger + pg_net) after a booking is made, moved or cancelled. Deployed with verify_jwt = false:
// the caller must send the shared x-hook-secret, which lives in Vault together with the Apps Script settings.
import { createClient } from 'npm:@supabase/supabase-js@2'

const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS')
const secret = secretKeys ? JSON.parse(secretKeys).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(Deno.env.get('SUPABASE_URL')!, secret, { auth: { persistSession: false, autoRefreshToken: false } })

type Config = { meet_hook_secret?: string; meet_script_secret?: string; meet_script_url?: string }
type ScriptReply = { ok: boolean; eventId?: string; meetUrl?: string; error?: string }

/** reserved domains (RFC 2606 / 6761) */
const UNDELIVERABLE = /@(?:[^@]+\.)?(?:example\.(?:com|net|org)|example|test|invalid|localhost|local|internal)$/i

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** 'yyyy-m-d' + 'HH:MM' in Bangkok time → RFC 3339 */
const at = (key: string, hhmm: string) => {
  const [y, m, d] = key.split('-')
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T${hhmm}:00+07:00`
}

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
      return { ok: false, error: `bad reply (${res.status}): ${text.slice(0, 200)}` }
    }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

type BookingRow = { email: string; event_id: string; date: string; time: string; end_time: string; queue: number; note: string; meet_event_id: string | null; meet_url: string | null }

async function sync(cfg: Config, email: string) {
  const { data: b } = await admin
    .from('bookings')
    .select('email, event_id, date, time, end_time, queue, note, meet_event_id, meet_url')
    .eq('email', email)
    .maybeSingle<BookingRow>()
  if (!b) return { ok: true, skipped: 'no booking' }

  const [{ data: ev }, { data: c }] = await Promise.all([
    admin.from('events').select('name').eq('id', b.event_id).maybeSingle(),
    admin.from('candidates').select('name, phone').eq('email', email).maybeSingle(),
  ])
  const code = `A${String(b.queue).padStart(2, '0')}`
  const payload = {
    title: `สัมภาษณ์ฝึกงาน ${ev?.name ?? ''} · ${c?.name ?? email} (คิว ${code})`,
    description: [
      `ผู้สมัคร: ${c?.name ?? '-'}`,
      `อีเมล: ${email}`,
      c?.phone ? `โทร: ${c.phone}` : '',
      `ภาค: ${ev?.name ?? '-'} · คิว ${code}`,
      b.note ? `ข้อความถึง HR: ${b.note}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    start: at(b.date, b.time),
    end: at(b.date, b.end_time),
    // sample and test addresses can never receive mail: inviting them would only bounce back to the calendar owner
    attendees: UNDELIVERABLE.test(email) ? [] : [email],
  }

  const reply = await callScript(cfg, b.meet_event_id ? { action: 'update', eventId: b.meet_event_id, ...payload } : { action: 'create', ...payload })
  const where = admin.from('bookings')

  if (!b.meet_event_id && reply.eventId) {
    // another call may have made a room for this booking first: keep that one and remove ours
    const { data: saved } = await where
      .update({ meet_event_id: reply.eventId, meet_url: reply.meetUrl || null, meet_status: reply.ok ? 'ready' : 'failed' })
      .eq('email', email)
      .is('meet_event_id', null)
      .select('email')
    if (!saved?.length) await callScript(cfg, { action: 'delete', eventId: reply.eventId })
    return reply
  }
  if (reply.eventId) {
    await where.update({ meet_event_id: reply.eventId, meet_url: reply.meetUrl || b.meet_url, meet_status: reply.ok ? 'ready' : 'failed' }).eq('email', email)
    return reply
  }
  await where.update({ meet_status: 'failed' }).eq('email', email)
  return reply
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
    return json(await callScript(config, { action: 'delete', eventId: body.meet_event_id }))
  }
  if (body.op === 'upsert' && body.email) {
    const res = await sync(config, body.email)
    console.log(body.email, JSON.stringify(res))
    return json(res)
  }
  // bookings made before the Apps Script was set up (or that failed): make their rooms now, interviews still ahead only
  if (body.op === 'backfill') {
    const { data: rows } = await admin.from('bookings').select('email, date').is('meet_url', null)
    const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)
    const ahead = (rows ?? []).filter((r) => at(r.date, '00:00').slice(0, 10) >= today)
    const results: Record<string, unknown> = {}
    for (const r of ahead) results[r.email] = await sync(config, r.email)
    return json({ ok: true, count: ahead.length, results })
  }
  return json({ ok: false, error: 'invalid' }, 400)
})
