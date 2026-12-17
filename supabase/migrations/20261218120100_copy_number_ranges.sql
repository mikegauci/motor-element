update public.site_content
set data = jsonb_set(
      data,
      '{sections,2,body}',
      to_jsonb(regexp_replace(data #>> '{sections,2,body}', '([0-9])–([0-9])', '\1 to \2', 'g'))
    ),
    updated_at = now()
where key = 'policy_shipping'
  and data #>> '{sections,2,body}' ~ '[0-9]–[0-9]';

update public.faq_items
set answer = replace(answer, 'add 1–2 days for the artwork', 'add 1 to 2 days for the artwork')
where question = 'Do you offer expedited shipping?'
  and answer like '%add 1–2 days for the artwork%';
