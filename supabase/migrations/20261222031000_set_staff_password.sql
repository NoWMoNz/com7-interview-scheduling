-- Staff passwords may be 5 characters (HR's choice), but Supabase Auth refuses fewer than 6 when it sets one. Signing in
-- has no such limit, so the staff-admin function stores the password through this function instead.
-- Only for accounts in public.staff; candidates still go through Supabase Auth and need 6.
--
-- Undo: drop function public.set_staff_password(uuid, text); and let staff-admin pass the password to Auth again.

create or replace function public.set_staff_password(p_user_id uuid, p_password text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  -- bcrypt reads 72 bytes at most
  if p_password is null or length(p_password) < 5 or octet_length(p_password) > 72 then return false; end if;
  if not exists (select 1 from public.staff where user_id = p_user_id) then return false; end if;
  update auth.users
    set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now()
    where id = p_user_id;
  if not found then return false; end if;
  -- a new password signs the account out everywhere
  delete from auth.sessions where user_id = p_user_id;
  return true;
end $$;

revoke execute on function public.set_staff_password(uuid, text) from public, anon, authenticated;
grant execute on function public.set_staff_password(uuid, text) to service_role;
