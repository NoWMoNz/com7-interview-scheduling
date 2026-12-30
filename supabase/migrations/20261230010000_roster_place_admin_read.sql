-- HR sees where a candidate belongs before they book: the region and BU on HR's sheet, as last read when the candidate
-- signed in. Only the two values and the email they belong to, and only for admins; interviewers and candidates read
-- nothing here, and nobody can write from the browser.
--
-- Undo: drop policy "admins read where candidates belong" on public.roster_status;
--       revoke select (email, region, bu) on public.roster_status from authenticated;

grant select (email, region, bu) on public.roster_status to authenticated;

create policy "admins read where candidates belong" on public.roster_status
  for select to authenticated
  using ((select public.is_admin()));
