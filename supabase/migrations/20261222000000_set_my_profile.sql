-- An interviewer sets their own invitation email and the regions they interview for (one or more). Choosing a
-- region puts them on its events, which lets them see that region's candidates; unticking takes them off. They cannot
-- edit staff or event_interviewers directly, so this one function writes only their own rows.
--
-- Undo: drop function public.set_my_profile(text, text[]);

create or replace function public.set_my_profile(p_email text, p_regions text[]) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  mail text := lower(trim(coalesce(p_email, '')));
  old_mail text;
  picked text[];
  keys text[];
  standard constant text[] := array['กรุงเทพมหานคร', 'ปริมณฑล', 'ภาคกลาง', 'ภาคเหนือ', 'ภาคตะวันออกเฉียงเหนือ', 'ภาคตะวันออก', 'ภาคตะวันตก', 'ภาคใต้'];
begin
  select email into old_mail from public.staff where user_id = me and role = 'manager' for update;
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

  -- event_interviewers_changed() refreshes the calendar invites of the regions joined or left
  delete from public.event_interviewers i using public.events e
    where i.event_id = e.id and i.staff_id = me and not (public.region_key(e.name) = any(keys));
  insert into public.event_interviewers (event_id, staff_id)
    select id, me from public.events where public.region_key(name) = any(keys)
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

revoke execute on function public.set_my_profile(text, text[]) from public, anon;
grant execute on function public.set_my_profile(text, text[]) to authenticated;
