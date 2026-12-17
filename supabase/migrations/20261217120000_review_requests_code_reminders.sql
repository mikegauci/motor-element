alter table public.reviews
  add column order_id uuid references public.orders(id) on delete set null,
  add column photo_path text check (photo_path is null or char_length(photo_path) <= 200),
  add column incentivised boolean not null default false,
  add column reward_promotion_code_id text,
  add column reward_promotion_code text,
  add column reward_expires_at timestamptz,
  add column reward_email_id text,
  add column reward_sent_at timestamptz,
  add column reward_error text,
  add constraint reviews_order_id_key unique (order_id);

alter table public.marketing_emails
  add column first_order_signup_id uuid references public.first_order_signups(id) on delete cascade;

alter table public.marketing_emails drop constraint marketing_emails_flow_check;
alter table public.marketing_emails add constraint marketing_emails_flow_check
  check (flow in ('checkout_recovery', 'saved_design', 'review_request', 'first_order_reminder'));

alter table public.marketing_emails drop constraint marketing_emails_check;
alter table public.marketing_emails add constraint marketing_emails_check check (
  (flow = 'checkout_recovery' and order_id is not null)
  or (flow = 'saved_design' and saved_design_id is not null)
  or (flow = 'review_request' and order_id is not null)
  or (flow = 'first_order_reminder' and first_order_signup_id is not null)
);

alter table public.marketing_emails add constraint marketing_emails_first_order_signup_id_step_key unique (first_order_signup_id, step);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-photos', 'review-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
