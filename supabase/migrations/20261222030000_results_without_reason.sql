-- 1. Candidates get their result from review_results, which has no reason and no shop: the HR page promises the reason is
--    never shown to them, but reading reviews after the announcement sent it to their browser. A trigger keeps the
--    table in step with reviews. The old way in is closed by 20261222040000_reviews_staff_only.sql, once the site
--    that reads review_results is live.
-- 2. book_slot also checks the day and the time are ones the event really offers. Until now only the page did, so a
--    page left open past midnight (or a direct API call) could book today, a closed day or a made-up time.
-- 3. A candidate cannot sign up with an address of staff sign-ins (<username>@staff.internal), which would keep HR from
--    creating that staff account.
--
-- Undo: drop trigger reviews_copy_result on public.reviews; drop function public.copy_review_result();
--       drop table public.review_results;
--       alter table public.candidates drop constraint candidates_not_staff_email;
--       then re-create book_slot from supabase/migrations/20261211050000_roster_unlisted_ok.sql

-- ---------- 1. results without the reason ----------

create table public.review_results (
  email text primary key references public.candidates(email) on delete cascade,
  result text not null check (result in ('pending', 'pass', 'fail')),
  reviewed_at timestamptz
);
alter table public.review_results enable row level security;
revoke all on public.review_results from anon, authenticated;
grant select on public.review_results to authenticated;

create policy "candidate reads own result after announce" on public.review_results for select to authenticated
  using (
    email = (select public.my_email())
    and exists (
      select 1 from public.bookings b join public.events e on e.id = b.event_id
      where b.email = review_results.email and e.announce_at is not null and e.announce_at <= now()
    )
  );

create or replace function public.copy_review_result() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.review_results where email = old.email;
    return old;
  end if;
  insert into public.review_results (email, result, reviewed_at) values (new.email, new.result, new.reviewed_at)
  on conflict (email) do update set result = excluded.result, reviewed_at = excluded.reviewed_at;
  return new;
end $$;
revoke execute on function public.copy_review_result() from public, anon, authenticated;

create trigger reviews_copy_result
after insert or update or delete on public.reviews
for each row execute function public.copy_review_result();

insert into public.review_results (email, result, reviewed_at)
  select email, result, reviewed_at from public.reviews;

alter publication supabase_realtime add table public.review_results;

-- ---------- 2. only days and times the event offers ----------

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

-- ---------- 3. staff sign-in addresses are not for candidates ----------

alter table public.candidates add constraint candidates_not_staff_email check (email not like '%@staff.internal');
