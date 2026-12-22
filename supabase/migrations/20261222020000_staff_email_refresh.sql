-- When a staff member's email changes (HR edits it, or they do), the calendar events of the regions they interview
-- for still invite the old address: mark those bookings pending so meet-sync updates the invited people.
create or replace function public.staff_email_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.bookings
  set meet_status = 'pending', meet_attempts = 0, meet_attempted_at = now() - interval '2 minutes'
  where meet_event_id is not null
    and event_id in (select event_id from public.event_interviewers where staff_id = new.user_id);
  return new;
end $$;
revoke execute on function public.staff_email_changed() from public, anon, authenticated;

create trigger staff_email_refresh
after update of email on public.staff
for each row when (old.email is distinct from new.email)
execute function public.staff_email_changed();
