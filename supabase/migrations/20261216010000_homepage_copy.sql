-- Refresh only original storefront copy. Preserve edited blocks, images and FAQ placement.

update public.site_content
set data = data || $new${"body": "Upload a shot of your car. Pick a style and preview your custom tee, right down to the wheels and stance.", "note": ""}$new$::jsonb, updated_at = now()
where key = 'hero' and data @> $old${"body": "Premium custom car apparel designed by you, powered by AI, and delivered with brute force quality. JDM-inspired, built for the street.", "note": "Free AI illustration included"}$old$::jsonb;

update public.site_content
set data = data || $new${"eyebrow": "HOW IT WORKS", "title": "FROM PHOTO TO PRINT", "steps": [{"icon": "upload", "title": "Pick your shot", "description": "Get the whole car in frame. A low three-quarter shot shows off the wheels, ride height and front end."}, {"icon": "sparkles", "title": "Make it yours", "description": "Choose an illustration style, swap the background and add your plate or a line of text."}, {"icon": "shirt", "title": "Check the fit", "description": "Preview the print on your tee, choose your colour and check the size guide. We print it to order."}]}$new$::jsonb, updated_at = now()
where key = 'how_it_works' and data @> $old${"eyebrow": "PROCESS ARCHITECTURE", "title": "HOW IT WORKS", "steps": [{"icon": "upload", "title": "UPLOAD", "description": "Simply upload a high quality photo of your ride. Our system handles any vehicle and angle."}, {"icon": "sparkles", "title": "CUSTOMIZE", "description": "Watch our advanced AI generate multiple design options and styles instantly. Customize and refine your design."}, {"icon": "shirt", "title": "WEAR", "description": "Get your custom apparel shipped directly to your door! Represent your build, everywhere."}]}$old$::jsonb;

update public.site_content
set data = data || $new${"items": [{"icon": "zap", "title": "Instant preview", "description": "See edits as you make them"}, {"icon": "award", "title": "Printed to order", "description": "Your design, straight onto the fabric"}, {"icon": "truck", "title": "Track your order", "description": "Follow your parcel from dispatch"}, {"icon": "shield-check", "title": "Print issue?", "description": "Send us a photo so we can help"}]}$new$::jsonb, updated_at = now()
where key = 'trust_strip' and data @> $old${"items": [{"icon": "award", "title": "Premium Quality", "description": "DTG printed on heavyweight apparel"}, {"icon": "truck", "title": "Fast Shipping", "description": "Produced & shipped within days"}, {"icon": "shield-check", "title": "Satisfaction Guarantee", "description": "Not happy? We'll make it right"}, {"icon": "zap", "title": "AI-Powered Design", "description": "Unique renders in seconds"}]}$old$::jsonb;

update public.site_content
set data = data || $new${"title": "WHICH CAR GOES ON YOUR TEE?", "body": "Your first car, your daily or the project car that took over the garage. Pick a photo and start designing."}$new$::jsonb, updated_at = now()
where key = 'cta_banner' and data @> $old${"title": "READY TO REP YOUR RIDE?", "body": "Upload a photo of your car, let our AI work its magic, and wear your build everywhere you go."}$old$::jsonb;

update public.faq_items
set question = 'How do I turn a photo into a car T-shirt?', answer = 'Upload a clear shot and choose a style. Your illustration usually takes about a minute. Add a background or text, then preview the print on your tee before ordering.', updated_at = now()
where question = 'How does the AI design process work?' and answer = 'It''s a simple 3-step process. First, upload a high-quality photo of your car — any make, model, or angle works. Our AI then turns it into an illustration of your vehicle in about a minute. You can tweak it, then customize the background, colors and text, and place it on the product of your choice. The whole thing takes under 5 minutes.' and home_position is not null;

update public.faq_items
set question = 'How is the artwork printed?', answer = 'We print directly onto the fabric of tees and hoodies. That keeps the print soft. Follow the care label to keep the colours looking sharp.', updated_at = now()
where question = 'What''s the print quality like?' and answer = 'Apparel is printed with DTG (Direct to Garment), so the ink goes into the fabric rather than sitting on top. It feels soft to the touch and holds up wash after wash when you follow the care label. Mugs are glossy ceramic with a vivid, durable print.' and home_position is not null;

update public.faq_items
set question = 'What if the print arrives damaged or wrong?', answer = 'Send us your order number and a photo of the problem. For damage, print defects or a design that doesn’t match your order, we’ll arrange a free reprint or refund. We can’t accept returns for a change of mind or the wrong size.', updated_at = now()
where question = 'What if I''m not happy with my order?' and answer = 'We stand behind every product we ship. If there''s a print defect, damage during shipping, or your order doesn''t match what you designed, contact us and we''ll arrange a free reprint or a refund. Because every item is made to order, we can''t accept returns for change of mind or a wrong size. See our returns policy for the details.' and home_position is not null;

update public.faq_items
set question = 'Will it arrive before my next meet?', answer = 'Allow {{production_days}} for printing, then usually {{shipping_days}} for delivery. Check the shipping options at checkout and watch for your tracking email once your order ships.', updated_at = now()
where question = 'How long does shipping take?' and answer in (
  'Once you place your order, production takes {{production_days}}. After that, delivery usually takes {{shipping_days}} depending on your location. Shipping is free, and you''ll get a tracking link by email as soon as your order leaves the facility.',
  'Once you place your order, production takes {{production_days}}. After that, delivery usually takes {{shipping_days}} depending on your location. Standard shipping is a flat $5.99, and you''ll get a tracking link by email as soon as your order leaves the facility. US t-shirt orders can choose express shipping at checkout for delivery in under a week.'
) and home_position is not null;

update public.faq_items
set question = 'What else can I put my car on?', answer = 'Choose a hoodie or ceramic mug, or put your artwork on the garage wall with a satin poster or matte canvas print.', updated_at = now()
where question = 'What products can I put my design on?' and answer = 'Right now we offer t-shirts, hoodies and mugs, with more product types on the way. Everything is printed on demand, so your design is made just for you.' and home_position is not null;

update public.faq_items
set question = 'Which angle works best for my car?', answer = 'A front three-quarter shot is a good starting point. If the wheels are the story, try a side profile. For a big wing or a custom rear end, shoot from behind. Keep the whole car in frame and use even light.', updated_at = now()
where question = 'Can I use any car photo?' and answer = 'Absolutely. Our AI handles everything from JDM legends to European exotics, American muscle, trucks, and motorcycles. Any angle works — front, rear, 3/4, rolling shot, you name it. For the best results, use a clear and well-lit photo where your vehicle is the main subject with minimal obstructions.' and home_position is not null;

-- Append gift and design questions without replacing existing CMS entries.
insert into public.faq_items (group_id, question, answer, position, home_position)
select g.id, v.question, v.answer,
  (select coalesce(max(position), -1) from public.faq_items where group_id = g.id) + v.ord,
  (select coalesce(max(home_position), -1) from public.faq_items) + v.ord
from public.faq_groups g
cross join (values
  (1, 'Can I use a photo of someone else’s car for a gift?', 'Yes. Use a photo you took yourself or one you have permission to use. For a surprise, look through your photos from a road trip or a car meet you went to together.'),
  (2, 'Can I use any make or model?', 'Yes. Your photo is the starting point, so you can use a classic, a modified daily driver or a one-off project. Pick a shot that shows the details you want in the artwork.'),
  (3, 'Can I add a registration number or a message?', 'Use the text tool to add a registration number, a nickname or a date. Choose a background and check the spelling and placement in the preview before you order.')
) as v(ord, question, answer)
where g.slug = 'design'
  and not exists (select 1 from public.faq_items where question = v.question);
