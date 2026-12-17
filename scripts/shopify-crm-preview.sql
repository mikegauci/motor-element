-- Rehearsal only. Do not overwrite an existing profile or revive marketing consent.
insert into public.customers (email, name, marketing_consent)
select s.email, s.full_name, false
from shopify_history.customers s
where s.email is not null and s.email <> 'info@motorelement.com'
  and not exists (select from public.customers c where lower(trim(c.email)) = s.email)
on conflict (email) do nothing;

-- Ambiguous and anonymised matches stay unlinked.
with matches as (
  select lower(trim(email)) as email, (array_agg(id))[1] as id
  from public.customers
  group by lower(trim(email))
  having count(*) = 1 and bool_and(anonymised_at is null)
)
update shopify_history.customers s set crm_id = m.id
from matches m
where s.email = m.email and s.email <> 'info@motorelement.com' and s.crm_id is null;
