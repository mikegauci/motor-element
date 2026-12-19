create table public.offer_settings (
  id smallint primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table public.offer_settings enable row level security;

create policy "offer_settings_public_read" on public.offer_settings
  for select to anon, authenticated
  using (true);

create policy "offer_settings_admin_all" on public.offer_settings
  for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' and (select private.active_staff()))
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' and (select private.active_staff()));

alter table public.orders add column offer_terms jsonb;
