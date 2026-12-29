-- A candidate who passed sees which shop they go to, together with the result (the reason still stays with HR).
--
-- Undo: alter table public.review_results drop column shop; then re-create copy_review_result from
--       supabase/migrations/20261222030000_results_without_reason.sql

alter table public.review_results add column shop text not null default '';

create or replace function public.copy_review_result() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.review_results where email = old.email;
    return old;
  end if;
  insert into public.review_results (email, result, reviewed_at, shop)
  values (new.email, new.result, new.reviewed_at, coalesce((select s.name from public.stores s where s.id = new.store_id), ''))
  on conflict (email) do update set result = excluded.result, reviewed_at = excluded.reviewed_at, shop = excluded.shop;
  return new;
end $$;

update public.review_results rr set shop = s.name
  from public.reviews r join public.stores s on s.id = r.store_id
  where r.email = rr.email;
