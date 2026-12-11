-- Not being on HR's applicant sheet no longer blocks a candidate: the sheet holds people HR has already worked on, so
-- someone missing from it is a new applicant who has not interviewed yet. Only ผลสัมภาษณ์ ไม่ผ่าน and the
-- ภูมิภาคที่ฝึกงาน restriction still apply. Same book_slot as 20261211040000_roster_check.sql minus the listed check.
--
-- Undo: re-create book_slot from supabase/migrations/20261211040000_roster_check.sql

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
