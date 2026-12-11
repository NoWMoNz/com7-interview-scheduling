-- Candidates are checked against HR's applicant sheet (Google Sheets), read live because HR keeps updating it:
--   * the national ID must be on the sheet (one account per ID),
--   * a candidate whose ผลสัมภาษณ์ is ไม่ผ่าน cannot register or book,
--   * once the sheet names a ภูมิภาคที่ฝึกงาน, only the event of that region can be booked.
-- The edge functions `register` and `roster-check` read the sheet and write roster_status; book_slot trusts only a
-- recent roster_status row, so a candidate cannot skip the check from the browser.
--
-- Undo: drop table public.roster_status; drop table public.app_settings;
--       drop index candidates_national_id; alter table public.candidates drop column national_id;
--       then re-create book_slot from supabase/migrations/20261209030000_cancel_lock_24h.sql

alter table public.candidates add column national_id text not null default '';
update public.candidates c set national_id = regexp_replace(coalesce(a.data ->> 'nationalId', ''), '\D', '', 'g')
from public.applications a where a.email = c.email;
create unique index candidates_national_id on public.candidates (national_id) where national_id <> '';

-- server-only settings (no policies: only the service role reads them). roster_csv_url = the sheet's CSV export link
create table public.app_settings (
  key text primary key,
  value text not null default ''
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;

-- what the sheet said about a candidate the last time it was read (written by the edge functions only)
create table public.roster_status (
  email text primary key references public.candidates(email) on delete cascade,
  listed boolean not null,
  failed boolean not null default false,
  region text not null default '',
  checked_at timestamptz not null default now()
);
alter table public.roster_status enable row level security;
revoke all on public.roster_status from anon, authenticated;

-- region names compare without spaces or zero-width characters (the sheet has some)
create or replace function public.region_key(p text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(coalesce(p, ''), '[\s​‌‍﻿]', '', 'g')
$$;

create or replace function public.book_slot(p_event_id text, p_date text, p_time text, p_end text, p_queue int, p_note text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  me text := public.my_email();
  ev public.events;
  cur public.bookings;
  rs public.roster_status;
  prev text;
  today date := (now() at time zone 'Asia/Bangkok')::date;
  starts timestamptz;
begin
  if me = '' or not exists (select 1 from public.candidates where email = me) then
    raise exception 'not_candidate' using errcode = 'P0001';
  end if;
  select * into ev from public.events where id = p_event_id;
  if not found or not ev.active or today < ev.book_from or today > ev.book_until then
    raise exception 'event_closed' using errcode = 'P0001';
  end if;
  -- the sheet check (roster-check runs it right before booking)
  select * into rs from public.roster_status where email = me;
  if not found or rs.checked_at < now() - interval '15 minutes' then
    raise exception 'roster_unchecked' using errcode = 'P0001';
  end if;
  if not rs.listed then
    raise exception 'roster_not_listed' using errcode = 'P0001';
  end if;
  if rs.failed then
    raise exception 'roster_failed' using errcode = 'P0001';
  end if;
  if public.region_key(rs.region) <> '' and public.region_key(rs.region) <> public.region_key(ev.name) then
    raise exception 'roster_region' using errcode = 'P0001';
  end if;
  select * into cur from public.bookings where email = me;
  if found then
    prev := cur.event_id;
    starts := public.booking_starts_at(cur.date, cur.time);
    if cur.status = 'waiting' and starts > now() and starts <= now() + interval '24 hours' then
      raise exception 'too_late' using errcode = 'P0001';
    end if;
  end if;
  if prev is not null and prev <> p_event_id then
    delete from public.reviews where email = me;
  end if;
  insert into public.bookings (email, event_id, date, time, end_time, queue, note, status, booked_at)
  values (me, p_event_id, p_date, p_time, p_end, p_queue, coalesce(p_note, ''), 'waiting', now())
  on conflict (email) do update set
    event_id = excluded.event_id, date = excluded.date, time = excluded.time, end_time = excluded.end_time,
    queue = excluded.queue, note = excluded.note, status = 'waiting', booked_at = now(), link = null;
end $$;
