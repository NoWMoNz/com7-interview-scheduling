-- The shop list (ID, full name, BU) from HR's zone file. When an interviewer marks a candidate "pass" they enter the
-- shop's ID, and the review keeps it. Only these three columns are kept: the file's contacts and addresses are not used.
-- The rows are loaded by hand (about 1,100 shops), not by this migration.
--
-- Undo: alter table public.reviews drop constraint reviews_pass_needs_store; alter table public.reviews drop column store_id;
--       drop table public.stores;

create table public.stores (
  id text primary key,
  name text not null,
  bu text not null default ''
);
alter table public.stores enable row level security;
grant select on public.stores to authenticated;

-- staff (HR and interviewers) look shops up; candidates never read this table
create policy "staff reads stores" on public.stores for select to authenticated
  using ((select public.is_staff()));

alter table public.reviews add column store_id text references public.stores(id);

-- a pass always names the shop; any other result carries none
alter table public.reviews add constraint reviews_pass_needs_store check ((result = 'pass') = (store_id is not null));
