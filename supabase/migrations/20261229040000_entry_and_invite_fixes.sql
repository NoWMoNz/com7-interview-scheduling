-- 1. Only someone HR passed may book. Until now the page let only them in, but book_slot itself stopped only a fail, so
--    someone still waiting for the result (or taken off the sheet) with an old sign-in could book. roster_status now
--    remembers whether the sheet said "pass"; null = written before this column, which is let through as before.
-- 2. A changed email also re-queues a booking whose room was never made (often because Google refused the old address),
--    not only one that has a room.
-- 3. applications.data.meetEmail is text: the row is the candidate's own to write, and the pages show it.
--
-- Undo: alter table public.applications drop constraint applications_meet_email_text;
--       re-create meet_email_changed from 20261229030000_meet_email_upcoming.sql
--       and book_slot from 20261222030000_results_without_reason.sql;
--       alter table public.roster_status drop column passed;

-- ---------- 1. only a pass may book ----------

alter table public.roster_status add column passed boolean;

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
  day date;
  starts timestamptz;
begin
  if me = '' or not exists (select 1 from public.candidates where email = me) then
    raise exception 'not_candidate' using errcode = 'P0001';
  end if;
  select * into ev from public.events where id = p_event_id;
  if not found or not ev.active or today < ev.book_from or today > ev.book_until then
    raise exception 'event_closed' using errcode = 'P0001';
  end if;

  -- a weekday from tomorrow on, inside the interview dates, that HR has not closed ('yyyy-m-d', as the app writes it:
  -- another spelling of the same day would count its seats separately)
  if p_date !~ '^\d{4}-\d{1,2}-\d{1,2}$' then
    raise exception 'day_closed' using errcode = 'P0001';
  end if;
  day := p_date::date;
  if p_date <> to_char(day, 'FMYYYY-FMMM-FMDD')
    or day <= today or day < ev.interview_from or day > ev.interview_to
    or extract(isodow from day) > 5
    or p_date = any(ev.closed_days) then
    raise exception 'day_closed' using errcode = 'P0001';
  end if;
  -- inside the event's hours and as long as its interviews are
  if p_time !~ '^\d{2}:\d{2}$' or p_end !~ '^\d{2}:\d{2}$'
    or p_time < ev.day_start or p_end > ev.day_end
    or p_end::time - p_time::time <> make_interval(mins => ev.minutes)
    or p_queue not between 1 and 100 then
    raise exception 'day_closed' using errcode = 'P0001';
  end if;

  -- the sheet check (roster-check runs it right before booking)
  select * into rs from public.roster_status where email = me;
  if not found or rs.checked_at < now() - interval '15 minutes' then
    raise exception 'roster_unchecked' using errcode = 'P0001';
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
  elsif rs.passed is false then
    -- only someone HR passed may book; someone who already has a booking may still move it
    raise exception 'roster_not_passed' using errcode = 'P0001';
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

-- ---------- 2. a changed email retries a room that was never made ----------

create or replace function public.meet_email_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (case when tg_op = 'UPDATE' then old.data->>'meetEmail' end) is distinct from new.data->>'meetEmail' then
    -- only today's and later interviews: meet-sync skips past ones, which would stay pending for good
    update public.bookings
    set meet_status = 'pending', meet_attempts = 0, meet_attempted_at = now() - interval '2 minutes'
    where email = new.email
      and to_date(date, 'YYYY-MM-DD') >= (now() at time zone 'Asia/Bangkok')::date;
  end if;
  return new;
end $$;
revoke execute on function public.meet_email_changed() from public, anon, authenticated;

-- ---------- 3. the meeting email is text ----------

alter table public.applications add constraint applications_meet_email_text
  check (jsonb_typeof(data->'meetEmail') = 'string');
