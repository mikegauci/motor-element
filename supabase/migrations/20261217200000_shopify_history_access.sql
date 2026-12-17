-- Only server code holding the service key may call this reader.
create function public.read_shopify_history(email_filter text default null, page_number integer default 1, reviews_only boolean default false)
returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object(
 'total',(select count(*) from shopify_history.orders o join shopify_history.customers c on c.shopify_id=o.candidate_id or c.shopify_id=o.historical_phone_candidate
 where (email_filter is null or (o.candidate_id is not null and c.email=lower(trim(email_filter)))) and (not reviews_only or o.review_reason is not null)),
 'orders',coalesce((select jsonb_agg(row_data order by placed_at desc,shopify_id desc) from (
 select o.placed_at,o.shopify_id,jsonb_build_object('number',o.order_number,'placedAt',o.placed_at,'customerName',c.full_name,'email',c.email,
 'status',o.fulfillment_status,'financialStatus',o.financial_status,'paid',o.net_paid_cents,'review',o.review_reason,'balance',o.admin_balance_cents,
 'items',(select coalesce(jsonb_agg(jsonb_build_object('title',i.title,'quantity',i.quantity) order by i.line_no),'[]'::jsonb) from shopify_history.items i where i.order_id=o.shopify_id)) row_data
 from shopify_history.orders o join shopify_history.customers c on c.shopify_id=o.candidate_id or c.shopify_id=o.historical_phone_candidate
 where (email_filter is null or (o.candidate_id is not null and c.email=lower(trim(email_filter)))) and (not reviews_only or o.review_reason is not null)
 order by o.placed_at desc,o.shopify_id desc limit 25 offset (greatest(1,least(page_number,100000))-1)*25
 ) rows),'[]'::jsonb));
$$;
revoke all on function public.read_shopify_history(text,integer,boolean) from public,anon,authenticated;
grant execute on function public.read_shopify_history(text,integer,boolean) to service_role;
