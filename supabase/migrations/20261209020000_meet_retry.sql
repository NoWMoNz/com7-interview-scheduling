-- Applied to project czdsjshytzoctdmylstm on 2026-12-09 as migration "meet_retry".
-- Retries for the Google Meet automation: attempt counters, a list of calendar events still to delete,
-- and a cron job that asks meet-sync to sweep every minute.

-- how many times a booking's room has been tried, and when
alter table public.bookings
  add column meet_attempts int not null default 0,
  add column meet_attempted_at timestamptz;

-- calendar events that still have to be deleted. The booking row is gone by then, so this is the only record.
create table public.meet_cleanup (
  meet_event_id text primary key,
  created_at timestamptz not null default now(),
  attempts int not null default 0,
  attempted_at timestamptz,
  last_error text
);
alter table public.meet_cleanup enable row level security;  -- no policies: only the server (secret key) touches it
revoke all on public.meet_cleanup from anon, authenticated;

-- a new or moved booking starts a fresh round of attempts
create or replace function public.meet_mark_pending() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or (old.event_id, old.date, old.time, old.end_time) is distinct from (new.event_id, new.date, new.time, new.end_time) then
    new.meet_status := 'pending';
    new.meet_attempts := 0;
    new.meet_attempted_at := now();
  end if;
  return new;
end $$;

-- a cancelled booking leaves a cleanup record first (so a failed delete is retried), then tries the fast path
create or replace function public.meet_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  body jsonb;
begin
  if tg_op = 'DELETE' then
    if old.meet_event_id is null then return old; end if;
    insert into public.meet_cleanup (meet_event_id) values (old.meet_event_id) on conflict do nothing;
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

-- every minute: if any room or deletion is still waiting, ask meet-sync to sweep (it applies its own back-off)
create extension if not exists pg_cron;
select cron.schedule('meet-sweep', '* * * * *', $$
  select net.http_post(
    url := 'https://czdsjshytzoctdmylstm.supabase.co/functions/v1/meet-sync',
    body := '{"op":"sweep"}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-hook-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'meet_hook_secret')
    ),
    timeout_milliseconds := 120000
  )
  where exists (select 1 from public.bookings where meet_status = 'pending' and meet_attempts < 6)
     or exists (select 1 from public.meet_cleanup where attempts < 12)
$$);
