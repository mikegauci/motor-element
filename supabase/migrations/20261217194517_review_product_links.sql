alter table public.reviews add column if not exists etsy_listing_id text;

create index if not exists reviews_etsy_listing_id_idx
  on public.reviews (etsy_listing_id)
  where etsy_listing_id is not null;

alter table public.products add column if not exists etsy_listing_ids text[] not null default '{}';
