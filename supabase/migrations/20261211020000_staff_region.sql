-- Which region (ภาค) an interviewer works in. Shown on the user list and in the interviewer picker so HR can
-- tell who to put on each region's event. It is a label only: who actually sees a region's candidates is still
-- decided by event_interviewers (see 20261211010000_interviewers_see_own_region.sql).
--
-- Undo: alter table public.staff drop column region;

alter table public.staff add column region text not null default '';
