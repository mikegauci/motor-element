create table public.etsy_listing_ratings (
  listing_id text primary key,
  rating_count integer not null check (rating_count >= 0),
  rating_sum integer not null check (rating_sum >= 0),
  refreshed_at timestamptz not null default now()
);

alter table public.etsy_listing_ratings enable row level security;
