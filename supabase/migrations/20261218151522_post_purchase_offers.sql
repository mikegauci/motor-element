alter table public.orders
  add column offer_parent_id uuid references public.orders(id),
  add column offer_stage text check (offer_stage in ('confirmation','artwork')),
  add column combined_shipping boolean not null default false,
  add column has_combined_shipping boolean not null default false,
  add constraint offer_link check ((offer_parent_id is null) = (offer_stage is null));

-- A double click, another tab or a webhook retry cannot buy the same offer twice.
create unique index orders_offer_once on public.orders(offer_parent_id, offer_stage)
  where offer_parent_id is not null and status not in ('expired','cancelled');
create index orders_offer_parent on public.orders(offer_parent_id) where offer_parent_id is not null;

-- Serialize joining a held order with the admin releasing it for production.
create function public.join_held_order() returns trigger language plpgsql
set search_path = '' as $$
begin
  if new.offer_parent_id is not null and old.status = 'pending' and new.status = 'paid'
     and new.shipping_method = 'standard' then
    update public.orders set has_combined_shipping = true
    where id = new.offer_parent_id and status = 'awaiting_artwork'
      and printify_order_id is null and shipping_method = 'standard'
      and customer_email = new.customer_email and shipping_address = new.shipping_address
      and amount_refunded = 0;
    new.combined_shipping := found;
  end if;
  return new;
end $$;
create trigger join_held_order before update of status on public.orders
for each row execute function public.join_held_order();

create function public.sync_combined_shipping() returns trigger language plpgsql
set search_path = '' as $$
begin
  update public.orders set
    status = case when new.status in ('in_production','shipped','delivered','fulfillment_failed','paid')
                  then new.status else status end,
    printify_status = new.printify_status, printify_status_at = new.printify_status_at,
    tracking_carrier = new.tracking_carrier, tracking_number = new.tracking_number,
    tracking_url = new.tracking_url, shipped_at = new.shipped_at, delivered_at = new.delivered_at,
    shipments = new.shipments
  where offer_parent_id = new.id and combined_shipping and status not in ('cancelled','refunded');
  return new;
end $$;
create trigger sync_combined_shipping after update of status, shipments, printify_status on public.orders
for each row when (new.has_combined_shipping) execute function public.sync_combined_shipping();
revoke execute on function public.join_held_order(), public.sync_combined_shipping() from public;
