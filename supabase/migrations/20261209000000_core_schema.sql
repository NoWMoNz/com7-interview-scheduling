-- Applied to project czdsjshytzoctdmylstm (interview-scheduling) on 2026-12-09
-- as migrations "core_schema" and "tighten_function_grants".

-- ---------- tables ----------

create table public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username = lower(username)),
  name text not null,
  role text not null check (role in ('admin', 'manager')),
  title text not null default '',
  created_at timestamptz not null default now()
);

create table public.events (
  id text primary key,
  name text not null,
  book_from date not null,
  book_until date not null,
  interview_from date not null,
  interview_to date not null,
  day_start text not null,
  day_end text not null,
  lunch boolean not null default true,
  minutes int not null check (minutes between 10 and 180),
  capacity int not null check (capacity between 1 and 20),
  active boolean not null default true,
  closed_days text[] not null default '{}',
  announce_at timestamptz,
  edits jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create table public.candidates (
  email text primary key check (email = lower(email)),
  user_id uuid unique references auth.users(id) on delete set null,
  name text not null,
  phone text not null default '',
  university text not null default '',
  major text not null default '',
  created_at timestamptz not null default now()
);

-- HR's decision lives apart from the profile so a candidate can only read it once their event is announced
create table public.reviews (
  email text primary key references public.candidates(email) on delete cascade,
  result text not null check (result in ('pending', 'pass', 'fail')),
  reason text not null default '',
  reviewed_at timestamptz
);

create table public.bookings (
  email text primary key references public.candidates(email) on delete cascade,
  event_id text not null references public.events(id),
  date text not null,          -- the app's dateKey(): yyyy-m-d
  time text not null,          -- HH:MM
  end_time text not null,
  queue int not null,
  note text not null default '',
  status text not null default 'waiting' check (status in ('waiting', 'done', 'noshow')),
  booked_at timestamptz not null default now(),
  link text,                   -- a link HR attached by hand
  meet_url text,               -- the Google Meet room made automatically
  meet_event_id text,
  meet_status text check (meet_status in ('pending', 'ready', 'failed'))
);
create index bookings_event_date on public.bookings (event_id, date);

create table public.applications (
  email text primary key references public.candidates(email) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- seats taken per slot: public, so candidates see availability without seeing who booked
create table public.slot_usage (
  event_id text not null references public.events(id) on delete cascade,
  date text not null,
  time text not null,
  taken int not null default 0,
  primary key (event_id, date, time)
);

-- ---------- helpers ----------

create or replace function public.my_email() returns text
language sql stable set search_path = '' as $$
  select lower(coalesce((select auth.jwt()) ->> 'email', ''))
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid()))
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid()) and role = 'admin')
$$;

-- ---------- seat counting: one row lock per slot, so two people can never take the last seat ----------

create or replace function public.track_slot_usage() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  moved boolean := tg_op = 'UPDATE' and (old.event_id, old.date, old.time) is distinct from (new.event_id, new.date, new.time);
  n int;
  cap int;
begin
  if tg_op = 'DELETE' or moved then
    update public.slot_usage set taken = greatest(taken - 1, 0)
    where event_id = old.event_id and date = old.date and time = old.time;
  end if;
  if tg_op = 'INSERT' or moved then
    insert into public.slot_usage (event_id, date, time, taken) values (new.event_id, new.date, new.time, 1)
    on conflict (event_id, date, time) do update set taken = public.slot_usage.taken + 1
    returning taken into n;
    select capacity into cap from public.events where id = new.event_id;
    if n > cap then
      raise exception 'slot_full' using errcode = 'P0001';
    end if;
  end if;
  return coalesce(new, old);
end $$;

create trigger bookings_slot_usage
after insert or update or delete on public.bookings
for each row execute function public.track_slot_usage();

-- ---------- candidate booking ----------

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
  -- applying to a different event is a new application: an earlier decision does not carry over
  if prev is not null and prev <> p_event_id then
    delete from public.reviews where email = me;
  end if;
  insert into public.bookings (email, event_id, date, time, end_time, queue, note, status, booked_at)
  values (me, p_event_id, p_date, p_time, p_end, p_queue, coalesce(p_note, ''), 'waiting', now())
  on conflict (email) do update set
    event_id = excluded.event_id, date = excluded.date, time = excluded.time, end_time = excluded.end_time,
    queue = excluded.queue, note = excluded.note, status = 'waiting', booked_at = now(),
    link = null, meet_url = null, meet_event_id = null, meet_status = null;
end $$;

revoke execute on function public.book_slot(text, text, text, text, int, text) from public, anon;
grant execute on function public.book_slot(text, text, text, text, int, text) to authenticated;

-- ---------- row level security ----------

alter table public.staff enable row level security;
alter table public.events enable row level security;
alter table public.candidates enable row level security;
alter table public.reviews enable row level security;
alter table public.bookings enable row level security;
alter table public.applications enable row level security;
alter table public.slot_usage enable row level security;

grant select on public.events, public.slot_usage to anon, authenticated;
grant select on public.staff, public.candidates to authenticated;
grant select, insert, update, delete on public.events, public.reviews, public.bookings, public.applications to authenticated;

create policy "staff read staff" on public.staff for select to authenticated using ((select public.is_staff()));

create policy "anyone reads events" on public.events for select to anon, authenticated using (true);
create policy "admin adds events" on public.events for insert to authenticated with check ((select public.is_admin()));
create policy "admin edits events" on public.events for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin removes events" on public.events for delete to authenticated using ((select public.is_admin()));

create policy "anyone reads seats" on public.slot_usage for select to anon, authenticated using (true);

create policy "own or staff reads candidates" on public.candidates for select to authenticated
  using ((select public.is_staff()) or email = (select public.my_email()));

create policy "staff reads reviews, candidate after announce" on public.reviews for select to authenticated
  using (
    (select public.is_staff())
    or (
      email = (select public.my_email())
      and exists (
        select 1 from public.bookings b join public.events e on e.id = b.event_id
        where b.email = reviews.email and e.announce_at is not null and e.announce_at <= now()
      )
    )
  );
create policy "staff writes reviews" on public.reviews for insert to authenticated with check ((select public.is_staff()));
create policy "staff edits reviews" on public.reviews for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "staff removes reviews" on public.reviews for delete to authenticated using ((select public.is_staff()));

create policy "own or staff reads bookings" on public.bookings for select to authenticated
  using ((select public.is_staff()) or email = (select public.my_email()));
create policy "staff edits bookings" on public.bookings for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "own or staff cancels bookings" on public.bookings for delete to authenticated
  using ((select public.is_staff()) or email = (select public.my_email()));

create policy "own or staff reads applications" on public.applications for select to authenticated
  using ((select public.is_staff()) or email = (select public.my_email()));
create policy "own or staff adds applications" on public.applications for insert to authenticated
  with check ((select public.is_staff()) or email = (select public.my_email()));
create policy "own or staff edits applications" on public.applications for update to authenticated
  using ((select public.is_staff()) or email = (select public.my_email()))
  with check ((select public.is_staff()) or email = (select public.my_email()));

-- ---------- realtime ----------

alter publication supabase_realtime add table public.staff, public.events, public.candidates, public.reviews, public.bookings, public.applications, public.slot_usage;

-- ---------- resume files ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 5242880, array['application/pdf']);

create policy "candidate uploads own resume" on storage.objects for insert to authenticated
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select public.my_email()));
create policy "candidate replaces own resume" on storage.objects for update to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select public.my_email()));
create policy "own or staff reads resumes" on storage.objects for select to authenticated
  using (bucket_id = 'resumes' and ((select public.is_staff()) or (storage.foldername(name))[1] = (select public.my_email())));

-- ---------- tighten_function_grants ----------

-- the seat counter only runs as a trigger
revoke execute on function public.track_slot_usage() from public, anon, authenticated;
-- policies for signed-in users need these; guests never do
revoke execute on function public.is_staff() from public, anon;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_admin() to authenticated;
