-- Execute em um projeto novo do Supabase.
begin;
create table public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);
alter table public.user_data enable row level security;
revoke all on public.user_data from public, anon, authenticated;
grant select, insert, update on public.user_data to authenticated;
create policy echo_owner on public.user_data for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create table public.resolve_cache (
  key text primary key,
  video_id text not null,
  created_at timestamptz not null default now()
);
alter table public.resolve_cache enable row level security;
revoke all on public.resolve_cache from public, anon, authenticated;
grant select, insert, update on public.resolve_cache to service_role;
commit;
