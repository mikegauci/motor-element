alter table public.marketing_emails drop constraint marketing_emails_flow_check;
alter table public.marketing_emails add constraint marketing_emails_flow_check
  check (flow in ('checkout_recovery', 'saved_design', 'review_request', 'first_order_reminder', 'win_back'));

alter table public.marketing_emails drop constraint marketing_emails_check;
alter table public.marketing_emails add constraint marketing_emails_check check (
  (flow = 'checkout_recovery' and order_id is not null)
  or (flow = 'saved_design' and saved_design_id is not null)
  or (flow = 'review_request' and order_id is not null)
  or (flow = 'first_order_reminder' and first_order_signup_id is not null)
  or (flow = 'win_back' and order_id is not null)
);
