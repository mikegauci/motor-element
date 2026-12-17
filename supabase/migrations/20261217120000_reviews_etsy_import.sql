alter table public.reviews
  add column reviewed_at timestamptz,
  add column etsy_review_id text unique;

update public.reviews
set reviewed_at = to_timestamp(date_label, 'Mon YYYY')
where reviewed_at is null
  and date_label ~ '^[A-Z][a-z]{2} [0-9]{4}$';
