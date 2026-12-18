alter table public.orders add column order_number integer;

create unique index orders_order_number_key on public.orders (order_number);

create sequence public.order_number_seq as integer;

select setval(
  'public.order_number_seq',
  coalesce(
    (select max(nullif(regexp_replace(order_number, '\D', '', 'g'), '')::integer) from shopify_history.orders),
    1000
  )
);

create function public.assign_order_number() returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.order_number is null and new.channel = 'web' and new.paid_at is not null then
    new.order_number := nextval('public.order_number_seq');
  end if;
  return new;
end;
$$;

create trigger orders_assign_order_number
  before insert or update of paid_at, channel on public.orders
  for each row execute function public.assign_order_number();

update public.orders o
set order_number = numbered.n
from (
  select id, nextval('public.order_number_seq')::integer as n
  from (
    select id from public.orders
    where channel = 'web' and paid_at is not null and order_number is null
    order by paid_at, created_at
  ) ordered
) numbered
where o.id = numbered.id;

revoke all on function public.assign_order_number() from public, anon, authenticated;
