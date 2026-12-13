alter table public.orders
  add column if not exists shipping_method text not null default 'standard',
  add column if not exists amount_shipping integer not null default 0;

alter table public.orders
  drop constraint if exists orders_shipping_method_check;

alter table public.orders
  add constraint orders_shipping_method_check
  check (shipping_method in ('standard', 'express'));

alter table public.orders
  drop constraint if exists orders_amount_shipping_check;

alter table public.orders
  add constraint orders_amount_shipping_check
  check (amount_shipping >= 0);
