-- Any staff member (admin or interviewer) can set the Google email their own interview invitations go to.
-- They cannot edit the staff table itself (only the staff-admin function can), so this one function writes just
-- their own row's email. Applied to project czdsjshytzoctdmylstm on 2026-12-11.
--
-- Undo: drop function public.set_my_email(text);

create or replace function public.set_my_email(p_email text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  mail text := lower(trim(coalesce(p_email, '')));
begin
  if mail !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or length(mail) > 120 then
    return false;
  end if;
  update public.staff set email = mail where user_id = (select auth.uid());
  return found;
end $$;

revoke execute on function public.set_my_email(text) from public, anon;
grant execute on function public.set_my_email(text) to authenticated;
