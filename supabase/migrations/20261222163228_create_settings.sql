create table public.settings (
  id uuid primary key,
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  routine_start date,
  run_start date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint settings_id_is_user check (id = user_id)
);
alter table public.settings enable row level security;
revoke all on public.settings from anon, authenticated;
grant select, insert, update on public.settings to authenticated;
create policy settings_select on public.settings for select to authenticated using ((select auth.uid()) = user_id);
create policy settings_insert on public.settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy settings_update on public.settings for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
