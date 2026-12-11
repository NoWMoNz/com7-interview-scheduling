-- Applied to project czdsjshytzoctdmylstm on 2026-12-11 as migration "event_interviewers".
-- Interviewers per region: they are invited to every interview of it (their Google Calendar gets the event).

-- an email for each staff member, used to invite interviewers to the Meet events
alter table public.staff add column email text check (email is null or email = lower(email));

-- who interviews for which region (kept apart from events, which anyone can read: staff ids are login names)
create table public.event_interviewers (
  event_id text not null references public.events(id) on delete cascade,
  staff_id uuid not null references public.staff(user_id) on delete cascade,
  primary key (event_id, staff_id)
);
create index event_interviewers_staff on public.event_interviewers (staff_id);

alter table public.event_interviewers enable row level security;
grant select, insert, delete on public.event_interviewers to authenticated;
create policy "staff read event interviewers" on public.event_interviewers for select to authenticated
  using ((select public.is_staff()));
create policy "admin adds event interviewers" on public.event_interviewers for insert to authenticated
  with check ((select public.is_admin()));
create policy "admin removes event interviewers" on public.event_interviewers for delete to authenticated
  using ((select public.is_admin()));

alter publication supabase_realtime add table public.event_interviewers;

-- when the interviewers of a region change (or an interviewer is removed), the calendar events of its bookings are
-- refreshed by the retry job: it marks them pending and meet-sync updates the invited people
create or replace function public.event_interviewers_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ev text := coalesce(new.event_id, old.event_id);
begin
  update public.bookings
  set meet_status = 'pending', meet_attempts = 0, meet_attempted_at = now() - interval '2 minutes'
  where event_id = ev and meet_event_id is not null;
  return coalesce(new, old);
end $$;
revoke execute on function public.event_interviewers_changed() from public, anon, authenticated;

create trigger event_interviewers_refresh
after insert or delete on public.event_interviewers
for each row execute function public.event_interviewers_changed();
