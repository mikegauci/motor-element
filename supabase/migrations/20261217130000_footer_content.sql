insert into public.site_content (key, data)
values (
  'footer',
  '{"description":"Custom car apparel, mugs and wall art made from your photos.","copyright":"Motor Element. All rights reserved.","slogan":"Built for the cars you build, drive and love."}'::jsonb
)
on conflict (key) do nothing;
