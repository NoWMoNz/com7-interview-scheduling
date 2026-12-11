-- Interviewers (role 'manager') see only the regions they are chosen for on the event page (event_interviewers).
-- Admins still see everything. A candidate who has no booking yet belongs to no region, so only admins see them.
--
-- Before this, every staff account could read and edit every region's bookings, candidates, applications,
-- decisions and resumes. The web page now hides what the rules refuse, but this file is what enforces it.
--
-- Undo: see the bottom of this file.

-- ---------- helpers ----------

-- is this region one of mine? (admins: every region)
create or replace function public.sees_event(p_event_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select public.is_admin()) or exists (
    select 1 from public.event_interviewers
    where event_id = p_event_id and staff_id = (select auth.uid())
  )
$$;

-- may staff see this candidate? Yes when the candidate booked one of my regions (admins: everyone)
create or replace function public.sees_candidate(p_email text) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select public.is_admin()) or exists (
    select 1
    from public.bookings b
    join public.event_interviewers i on i.event_id = b.event_id
    where b.email = p_email and i.staff_id = (select auth.uid())
  )
$$;

revoke execute on function public.sees_event(text), public.sees_candidate(text) from public, anon;
grant execute on function public.sees_event(text), public.sees_candidate(text) to authenticated;

-- ---------- bookings ----------

drop policy "own or staff reads bookings" on public.bookings;
create policy "own or region staff reads bookings" on public.bookings for select to authenticated
  using (email = (select public.my_email()) or (select public.sees_event(event_id)));

drop policy "staff edits bookings" on public.bookings;
create policy "region staff edits bookings" on public.bookings for update to authenticated
  using ((select public.sees_event(event_id))) with check ((select public.sees_event(event_id)));

drop policy "staff cancels bookings" on public.bookings;
create policy "region staff cancels bookings" on public.bookings for delete to authenticated
  using ((select public.sees_event(event_id)));

-- ---------- candidates ----------

drop policy "own or staff reads candidates" on public.candidates;
create policy "own or region staff reads candidates" on public.candidates for select to authenticated
  using (email = (select public.my_email()) or (select public.sees_candidate(email)));

-- ---------- reviews (HR's decision) ----------

drop policy "staff reads reviews, candidate after announce" on public.reviews;
create policy "region staff reads reviews, candidate after announce" on public.reviews for select to authenticated
  using (
    (select public.sees_candidate(email))
    or (
      email = (select public.my_email())
      and exists (
        select 1 from public.bookings b join public.events e on e.id = b.event_id
        where b.email = reviews.email and e.announce_at is not null and e.announce_at <= now()
      )
    )
  );

drop policy "staff writes reviews" on public.reviews;
create policy "region staff writes reviews" on public.reviews for insert to authenticated
  with check ((select public.sees_candidate(email)));

drop policy "staff edits reviews" on public.reviews;
create policy "region staff edits reviews" on public.reviews for update to authenticated
  using ((select public.sees_candidate(email))) with check ((select public.sees_candidate(email)));

drop policy "staff removes reviews" on public.reviews;
create policy "region staff removes reviews" on public.reviews for delete to authenticated
  using ((select public.sees_candidate(email)));

-- ---------- applications ----------

drop policy "own or staff reads applications" on public.applications;
create policy "own or region staff reads applications" on public.applications for select to authenticated
  using (email = (select public.my_email()) or (select public.sees_candidate(email)));

drop policy "own or staff adds applications" on public.applications;
create policy "own or region staff adds applications" on public.applications for insert to authenticated
  with check (email = (select public.my_email()) or (select public.sees_candidate(email)));

drop policy "own or staff edits applications" on public.applications;
create policy "own or region staff edits applications" on public.applications for update to authenticated
  using (email = (select public.my_email()) or (select public.sees_candidate(email)))
  with check (email = (select public.my_email()) or (select public.sees_candidate(email)));

-- ---------- resumes (storage; the first folder of a file's path is the candidate's email) ----------

drop policy "own or staff reads resumes" on storage.objects;
create policy "own or region staff reads resumes" on storage.objects for select to authenticated
  using (
    bucket_id = 'resumes'
    and ((storage.foldername(name))[1] = (select public.my_email()) or (select public.sees_candidate((storage.foldername(name))[1])))
  );

/*
-- Undo: put back the "every staff account sees everything" rules

drop policy "own or region staff reads bookings" on public.bookings;
create policy "own or staff reads bookings" on public.bookings for select to authenticated
  using ((select public.is_staff()) or email = (select public.my_email()));
drop policy "region staff edits bookings" on public.bookings;
create policy "staff edits bookings" on public.bookings for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy "region staff cancels bookings" on public.bookings;
create policy "staff cancels bookings" on public.bookings for delete to authenticated using ((select public.is_staff()));

drop policy "own or region staff reads candidates" on public.candidates;
create policy "own or staff reads candidates" on public.candidates for select to authenticated
  using ((select public.is_staff()) or email = (select public.my_email()));

drop policy "region staff reads reviews, candidate after announce" on public.reviews;
create policy "staff reads reviews, candidate after announce" on public.reviews for select to authenticated
  using (
    (select public.is_staff())
    or (email = (select public.my_email()) and exists (
      select 1 from public.bookings b join public.events e on e.id = b.event_id
      where b.email = reviews.email and e.announce_at is not null and e.announce_at <= now()))
  );
drop policy "region staff writes reviews" on public.reviews;
create policy "staff writes reviews" on public.reviews for insert to authenticated with check ((select public.is_staff()));
drop policy "region staff edits reviews" on public.reviews;
create policy "staff edits reviews" on public.reviews for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy "region staff removes reviews" on public.reviews;
create policy "staff removes reviews" on public.reviews for delete to authenticated using ((select public.is_staff()));

drop policy "own or region staff reads applications" on public.applications;
create policy "own or staff reads applications" on public.applications for select to authenticated
  using ((select public.is_staff()) or email = (select public.my_email()));
drop policy "own or region staff adds applications" on public.applications;
create policy "own or staff adds applications" on public.applications for insert to authenticated
  with check ((select public.is_staff()) or email = (select public.my_email()));
drop policy "own or region staff edits applications" on public.applications;
create policy "own or staff edits applications" on public.applications for update to authenticated
  using ((select public.is_staff()) or email = (select public.my_email()))
  with check ((select public.is_staff()) or email = (select public.my_email()));

drop policy "own or region staff reads resumes" on storage.objects;
create policy "own or staff reads resumes" on storage.objects for select to authenticated
  using (bucket_id = 'resumes' and ((select public.is_staff()) or (storage.foldername(name))[1] = (select public.my_email())));

drop function public.sees_candidate(text);
drop function public.sees_event(text);
*/
