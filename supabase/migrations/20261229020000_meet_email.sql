-- The candidate can set the address their meeting invite goes to (applications.data.meetEmail). When it changes after
-- the room was made, the calendar event still invites the old one: mark the booking pending so meet-sync updates it.
create or replace function public.meet_email_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (case when tg_op = 'UPDATE' then old.data->>'meetEmail' end) is distinct from new.data->>'meetEmail' then
    update public.bookings
    set meet_status = 'pending', meet_attempts = 0, meet_attempted_at = now() - interval '2 minutes'
    where email = new.email and meet_event_id is not null;
  end if;
  return new;
end $$;
revoke execute on function public.meet_email_changed() from public, anon, authenticated;

create trigger meet_email_refresh
after insert or update of data on public.applications
for each row execute function public.meet_email_changed();
