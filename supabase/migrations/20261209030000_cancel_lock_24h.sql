-- Applied to project czdsjshytzoctdmylstm on 2026-12-09 (run in the SQL editor) and tested: 15 checks as candidate and as HR.
-- The web page also hides the cancel / move buttons inside 24 hours; this file is what enforces it for direct API calls.
--
-- Rule: a candidate cannot cancel or move their booking once the interview is 24 hours away or closer.
-- Staff are exempt. A no-show may remove their booking to book again.
--
-- Undo (restores the previous policy and book_slot): see the bottom of this file.

-- 'yyyy-m-d' + 'HH:MM' (Bangkok time, as the app stores them) → a moment in time
create or replace function public.booking_starts_at(p_date text, p_time text) returns timestamptz
language sql stable set search_path = '' as $$
  select make_timestamptz(
    split_part(p_date, '-', 1)::int, split_part(p_date, '-', 2)::int, split_part(p_date, '-', 3)::int,
    split_part(p_time, ':', 1)::int, split_part(p_time, ':', 2)::int, 0, 'Asia/Bangkok')
$$;

-- a candidate can cancel their own booking only while the interview is more than 24 hours away
drop policy "own or staff cancels bookings" on public.bookings;
create policy "staff cancels bookings" on public.bookings for delete to authenticated
  using ((select public.is_staff()));
create policy "candidate cancels own booking early" on public.bookings for delete to authenticated
  using (
    email = (select public.my_email())
    and (status = 'noshow' or (status = 'waiting' and public.booking_starts_at(date, time) > now() + interval '24 hours'))
  );

-- moving to another slot is a change too: refused while a waiting interview is inside the 24 hours.
-- An interview that already happened (no-show, or booking another event after a result) is not locked.
create or replace function public.book_slot(p_event_id text, p_date text, p_time text, p_end text, p_queue int, p_note text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  me text := public.my_email();
  ev public.events;
  cur public.bookings;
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

-- ---------- undo ----------
-- drop policy "staff cancels bookings" on public.bookings;
-- drop policy "candidate cancels own booking early" on public.bookings;
-- create policy "own or staff cancels bookings" on public.bookings for delete to authenticated
--   using ((select public.is_staff()) or email = (select public.my_email()));
-- then re-create book_slot from supabase/migrations/20261209010000_meet_automation.sql
