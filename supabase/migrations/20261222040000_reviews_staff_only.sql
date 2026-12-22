-- Closes the candidates' way into reviews (it carries HR's reason and the shop); they read review_results instead.
-- Apply only AFTER the site that reads review_results is live, or announced results stop showing on the old one.
--
-- Undo: re-create "region staff reads reviews, candidate after announce" from 20261211010000_interviewers_see_own_region.sql

drop policy "region staff reads reviews, candidate after announce" on public.reviews;
create policy "region staff reads reviews" on public.reviews for select to authenticated
  using ((select public.sees_candidate(email)));
