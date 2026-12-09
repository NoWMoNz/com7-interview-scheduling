-- Applied to project czdsjshytzoctdmylstm on 2026-12-09 as migration "meet_automation".
-- Secrets are not in this file: Vault holds meet_hook_secret, meet_script_secret and meet_script_url
-- (create them with vault.create_secret(value, name)).

create extension if not exists pg_net with schema extensions;

-- only the server (secret key) can read the settings
create or replace function public.meet_config() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(name, decrypted_secret), '{}'::jsonb)
  from vault.decrypted_secrets where name in ('meet_hook_secret', 'meet_script_secret', 'meet_script_url')
$$;
revoke execute on function public.meet_config() from public, anon, authenticated;
grant execute on function public.meet_config() to service_role;

-- a new booking or a moved one needs its room made or moved
create or replace function public.meet_mark_pending() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or (old.event_id, old.date, old.time, old.end_time) is distinct from (new.event_id, new.date, new.time, new.end_time) then
    new.meet_status := 'pending';
  end if;
  return new;
end $$;

create trigger bookings_meet_pending
before insert or update on public.bookings
for each row execute function public.meet_mark_pending();

-- after the change commits, pg_net calls meet-sync (rolled back together with the booking if it fails)
create or replace function public.meet_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  body jsonb;
begin
  if tg_op = 'DELETE' then
    if old.meet_event_id is null then return old; end if;
    body := jsonb_build_object('op', 'delete', 'email', old.email, 'meet_event_id', old.meet_event_id);
  elsif tg_op = 'INSERT' or (old.event_id, old.date, old.time, old.end_time) is distinct from (new.event_id, new.date, new.time, new.end_time) then
    body := jsonb_build_object('op', 'upsert', 'email', new.email);
  else
    return new;
  end if;
  perform net.http_post(
    url := 'https://czdsjshytzoctdmylstm.supabase.co/functions/v1/meet-sync',
    body := body,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-hook-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'meet_hook_secret')
    ),
    timeout_milliseconds := 20000
  );
  return coalesce(new, old);
end $$;

create trigger bookings_meet_notify
after insert or update or delete on public.bookings
for each row execute function public.meet_notify();

revoke execute on function public.meet_mark_pending() from public, anon, authenticated;
revoke execute on function public.meet_notify() from public, anon, authenticated;

-- rebooking keeps the calendar event so it is moved, not duplicated (HR's hand-attached link still resets)
create or replace function public.book_slot(p_event_id text, p_date text, p_time text, p_end text, p_queue int, p_note text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  me text := public.my_email();
  ev public.events;
  prev text;
  today date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if me = '' or not exists (select 1 from public.candidates where email = me) then
    raise exception 'not_candidate' using errcode = 'P0001';
  end if;
  select * into ev from public.events where id = p_event_id;
  if not found or not ev.active or today < ev.book_from or today > ev.book_until then
    raise exception 'event_closed' using errcode = 'P0001';
  end if;
  select event_id into prev from public.bookings where email = me;
  if prev is not null and prev <> p_event_id then
    delete from public.reviews where email = me;
  end if;
  insert into public.bookings (email, event_id, date, time, end_time, queue, note, status, booked_at)
  values (me, p_event_id, p_date, p_time, p_end, p_queue, coalesce(p_note, ''), 'waiting', now())
  on conflict (email) do update set
    event_id = excluded.event_id, date = excluded.date, time = excluded.time, end_time = excluded.end_time,
    queue = excluded.queue, note = excluded.note, status = 'waiting', booked_at = now(), link = null;
end $$;
