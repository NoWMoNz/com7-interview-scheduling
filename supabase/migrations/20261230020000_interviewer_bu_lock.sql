-- An interviewer sees only their own BU's candidates. What they see follows event_interviewers, so nobody may be put on
-- an event of the other BU, by hand or otherwise. Whoever is not tied to a BU (HR, or an interviewer HR set to every
-- BU) goes with any event, the same rule as bu_fits() everywhere else.
--
-- When the BU of an event or of an interviewer changes later, the pairs that no longer fit are taken apart here. The
-- delete trigger on event_interviewers then refreshes the calendar invites.
--
-- Undo: drop trigger event_interviewers_bu on public.event_interviewers; drop trigger events_bu_changed on public.events;
--       drop trigger staff_bu_changed on public.staff; drop function public.check_interviewer_bu(), public.drop_other_bu();

create function public.check_interviewer_bu() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.staff s, public.events e
    where s.user_id = new.staff_id and e.id = new.event_id and not public.bu_fits(s.bu, e.bu)
  ) then
    raise exception 'interviewer_bu';
  end if;
  return new;
end $$;

create function public.drop_other_bu() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.event_interviewers i using public.staff s, public.events e
  where s.user_id = i.staff_id and e.id = i.event_id and not public.bu_fits(s.bu, e.bu);
  return null;
end $$;

revoke execute on function public.check_interviewer_bu() from public, anon, authenticated;
revoke execute on function public.drop_other_bu() from public, anon, authenticated;

create trigger event_interviewers_bu before insert or update on public.event_interviewers
  for each row execute function public.check_interviewer_bu();
create trigger events_bu_changed after update of bu on public.events
  for each row when (old.bu is distinct from new.bu) execute function public.drop_other_bu();
create trigger staff_bu_changed after update of bu on public.staff
  for each row when (old.bu is distinct from new.bu) execute function public.drop_other_bu();

-- pairs from before the rule
delete from public.event_interviewers i using public.staff s, public.events e
where s.user_id = i.staff_id and e.id = i.event_id and not public.bu_fits(s.bu, e.bu);
