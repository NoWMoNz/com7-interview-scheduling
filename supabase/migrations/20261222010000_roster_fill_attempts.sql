-- Wrong tries at roster-fill (the sign-up form's pre-fill), so phone numbers cannot be guessed.
-- Keys are hashes of a national ID or a network address; rows live for an hour. Only the edge function reads it.
create table public.roster_fill_attempts (
  id bigint generated always as identity primary key,
  key text not null,
  at timestamptz not null default now()
);

create index roster_fill_attempts_key_at on public.roster_fill_attempts (key, at);

alter table public.roster_fill_attempts enable row level security;
revoke all on public.roster_fill_attempts from anon, authenticated;
