-- Private import area. Never insert historical purchases into public.orders.
create schema shopify_history;
revoke all on schema shopify_history from public, anon, authenticated;

create table shopify_history.customers (
  shopify_id bigint primary key,
  email text unique check (email = lower(trim(email)) and email <> ''),
  full_name text not null,
  email_opt_in boolean not null,
  crm_id uuid unique references public.customers(id) on delete set null
);

create table shopify_history.orders (
  shopify_id bigint primary key,
  order_number text unique not null,
  -- Email matches are candidates only. They do not establish account access.
  candidate_id bigint references shopify_history.customers(shopify_id),
  placed_at timestamptz not null,
  financial_status text not null,
  fulfillment_status text not null,
  cancelled_at timestamptz,
  currency text not null check (currency = 'USD'),
  total_cents bigint not null check (total_cents >= 0),
  refunded_cents bigint not null check (refunded_cents >= 0),
  net_paid_cents bigint not null,
  historical_phone_candidate bigint references shopify_history.customers(shopify_id),
  admin_balance_cents bigint,
  review_reason text generated always as (
    case when admin_balance_cents < 0 then 'refund_owed'
         when admin_balance_cents > 0 then 'partial_payment' end
  ) stored,
  check (candidate_id is null or historical_phone_candidate is null),
  payment_mismatch boolean generated always as
    (net_paid_cents <> total_cents - refunded_cents) stored
);
create index on shopify_history.orders (candidate_id, placed_at desc);

create table shopify_history.items (
  order_id bigint references shopify_history.orders(shopify_id),
  line_no integer check (line_no > 0),
  title text not null,
  sku text,
  quantity integer not null check (quantity > 0),
  price_cents bigint not null check (price_cents >= 0),
  primary key (order_id, line_no)
);

revoke all on all tables in schema shopify_history from public, anon, authenticated;
alter table shopify_history.customers enable row level security;
alter table shopify_history.orders enable row level security;
alter table shopify_history.items enable row level security;
