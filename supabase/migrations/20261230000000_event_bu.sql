-- An event is for one region (ภาค) and one BU: 'banana' (BaNANA / Studio7) or 'icare' (iCare); '' = not tied to one.
--   * a candidate whom HR's sheet gives a BU books only that BU's events; HQ or blank on the sheet = either BU,
--     and the region restriction stays as it was,
--   * an interviewer who picks a region joins only the events of their own BU there. staff.bu starts from the unit
--     written in their title (iCare Operation / Operation Apple, Banana, BebePhone).
-- Go-live order: this file, then the functions roster-check, enter and staff-admin, then the web page.
--
-- Undo: re-create book_slot from 20261229040000_entry_and_invite_fixes.sql and set_my_profile from
--       20261222000000_set_my_profile.sql; drop function public.bu_fits(text, text);
--       alter table public.events drop column bu; alter table public.staff drop column bu;
--       alter table public.roster_status drop column bu;

alter table public.events add column bu text not null default '' check (bu in ('', 'banana', 'icare'));
alter table public.staff add column bu text not null default '' check (bu in ('', 'banana', 'icare'));
alter table public.roster_status add column bu text not null default '' check (bu in ('', 'banana', 'icare'));

update public.staff
set bu = case when title ilike '%iCare Operation%' then 'icare' else 'banana' end
where role = 'manager' and title ~* '(iCare Operation|Operation (Apple|Banana|BebePhone))';

-- whoever is not tied to a BU goes with any (same rule as fitsBu() in the app)
create function public.bu_fits(a text, b text) returns boolean
language sql immutable set search_path = '' as $$
  select a = '' or b = '' or a = b
$$;

-- ---------- booking: same as 20261229040000 plus the BU check ----------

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
  if not public.bu_fits(rs.bu, ev.bu) then
    raise exception 'roster_bu' using errcode = 'P0001';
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

-- ---------- interviewers: same as 20261222000000 but they join only their own BU's events ----------

create or replace function public.set_my_profile(p_email text, p_regions text[]) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  mail text := lower(trim(coalesce(p_email, '')));
  old_mail text;
  my_bu text;
  picked text[];
  keys text[];
  standard constant text[] := array['กรุงเทพมหานคร', 'ปริมณฑล', 'ภาคกลาง', 'ภาคเหนือ', 'ภาคตะวันออกเฉียงเหนือ', 'ภาคตะวันออก', 'ภาคตะวันตก', 'ภาคใต้'];
begin
  select email, bu into old_mail, my_bu from public.staff where user_id = me and role = 'manager' for update;
  if not found then return false; end if;
  if mail !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or length(mail) > 120 then return false; end if;

  -- trimmed names, no blanks, no repeats, in the order given
  select coalesce(array_agg(r order by n), '{}') into picked from (
    select trim(x) as r, min(ord) as n
    from unnest(coalesce(p_regions, '{}'::text[])) with ordinality as t(x, ord)
    where trim(x) <> ''
    group by trim(x)
  ) q;
  if cardinality(picked) = 0 or cardinality(picked) > 20 then return false; end if;
  -- only a standard region or the name of an event; no commas, they separate the saved list
  if exists (
    select 1 from unnest(picked) r
    where length(r) > 60 or position(',' in r) > 0
      or not (r = any(standard) or exists (select 1 from public.events e where public.region_key(e.name) = public.region_key(r)))
  ) then
    return false;
  end if;
  select array_agg(public.region_key(r)) into keys from unnest(picked) r;

  update public.staff set email = mail, region = array_to_string(picked, ', ') where user_id = me;

  -- event_interviewers_changed() refreshes the calendar invites of the regions joined or left. An event of the other
  -- BU that HR put them on by hand stays as long as its region is ticked.
  delete from public.event_interviewers i using public.events e
    where i.event_id = e.id and i.staff_id = me and not (public.region_key(e.name) = any(keys));
  insert into public.event_interviewers (event_id, staff_id)
    select id, me from public.events where public.region_key(name) = any(keys) and public.bu_fits(my_bu, bu)
    on conflict do nothing;

  -- a new address: move the invites of the regions they stay on to it
  if old_mail is distinct from mail then
    update public.bookings b
    set meet_status = 'pending', meet_attempts = 0, meet_attempted_at = now() - interval '2 minutes'
    where b.meet_event_id is not null
      and exists (select 1 from public.event_interviewers i where i.event_id = b.event_id and i.staff_id = me);
  end if;
  return true;
end $$;
