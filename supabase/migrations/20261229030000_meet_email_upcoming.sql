-- meet-sync skips interviews before today, so marking one of those pending would leave it pending for good and keep
-- the every-minute retry job calling for nothing. Only today's and later invites follow a changed email.
create or replace function public.meet_email_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (case when tg_op = 'UPDATE' then old.data->>'meetEmail' end) is distinct from new.data->>'meetEmail' then
    update public.bookings
    set meet_status = 'pending', meet_attempts = 0, meet_attempted_at = now() - interval '2 minutes'
    where email = new.email and meet_event_id is not null
      and to_date(date, 'YYYY-MM-DD') >= (now() at time zone 'Asia/Bangkok')::date;
  end if;
  return new;
end $$;
revoke execute on function public.meet_email_changed() from public, anon, authenticated;
