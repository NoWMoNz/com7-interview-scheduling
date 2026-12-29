-- How many trainees each shop takes. Marking a candidate "pass" at a shop with no place left asks before saving.
-- The numbers are loaded by hand from HR's quota file (sheet "Sheet1": column B = shop ID, column J = places);
-- a shop that is not in the file keeps 0. To load a new file: set every quota to 0, then set the new numbers.
--
-- Undo: drop function public.store_quota(text, text); alter table public.stores drop column quota;

alter table public.stores add column quota integer not null default 0 check (quota >= 0);

-- The passes are counted here because an interviewer can only read the reviews of their own events, while the
-- places of a shop are shared by all of them. p_email is left out of the count: it is the person being saved.
create function public.store_quota(p_store text, p_email text)
returns table (quota integer, used integer)
language sql stable security definer set search_path = ''
as $$
  select s.quota,
    (select count(*)::integer from public.reviews r
      where r.store_id = s.id and r.result = 'pass' and r.email <> lower(p_email))
  from public.stores s
  where s.id = p_store and (select public.is_staff())
$$;

revoke execute on function public.store_quota(text, text) from public, anon;
grant execute on function public.store_quota(text, text) to authenticated;
