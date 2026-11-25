-- Demo data for खबर हरतरफ. Safe to skip in production.
-- All sample articles are clearly marked "नमूना" (sample); delete them before launch:
--   delete from public.news_articles where 'demo' = any(tags);

insert into public.news_categories (name, slug, color, sort_order, show_in_nav, show_on_home) values
  ('देश',        'national',      '#d32f2f', 1,  true, true),
  ('दुनिया',      'world',         '#1565c0', 2,  true, true),
  ('राजनीति',    'politics',      '#6a1b9a', 3,  true, true),
  ('राज्य',       'states',        '#ef6c00', 4,  true, true),
  ('खेल',        'sports',        '#2e7d32', 5,  true, true),
  ('मनोरंजन',    'entertainment', '#c2185b', 6,  true, true),
  ('बिजनेस',     'business',      '#00838f', 7,  true, true),
  ('टेक',        'tech',          '#283593', 8,  true, false),
  ('लाइफस्टाइल', 'lifestyle',     '#ad1457', 9,  true, false),
  ('धर्म',        'religion',      '#f57f17', 10, true, false)
on conflict (slug) do nothing;

update public.news_site_settings
   set site_name = 'खबर हरतरफ',
       tagline   = 'हर खबर, हर तरफ से',
       about     = 'खबर हरतरफ एक हिंदी समाचार पोर्टल है जो देश, दुनिया, राजनीति, खेल, मनोरंजन और बिजनेस की ताज़ा खबरें आप तक पहुँचाता है।'
 where id = 1;

-- Sample articles: 3 per home category, spread over the last few days
insert into public.news_articles
  (title, slug, excerpt, content, cover_image_url, image_credit, category_id, author_name,
   tags, status, is_featured, is_breaking, is_special, views, published_at)
select
  'नमूना खबर: ' || c.name || ' से जुड़ी अहम खबर #' || n,
  c.slug || '-sample-news-' || n,
  'यह एक नमूना सारांश है। एडमिन पैनल से असली खबर जोड़ने पर यह जगह आपकी खबर का संक्षिप्त विवरण दिखाएगी।',
  '<p>यह एक <strong>नमूना लेख</strong> है जो वेबसाइट का लेआउट दिखाने के लिए जोड़ा गया है।</p>'
  || '<h2>मुख्य बातें</h2><ul><li>पहली अहम बात</li><li>दूसरी अहम बात</li><li>तीसरी अहम बात</li></ul>'
  || '<p>एडमिन पैनल में जाकर आप इस लेख को संपादित या हटा सकते हैं।</p>'
  || '<blockquote>“यह एक नमूना उद्धरण है।”</blockquote>'
  || '<p>लेख के अंत में और जानकारी यहाँ आएगी।</p>',
  'https://picsum.photos/seed/' || c.slug || n || '/1200/675',
  'Photo: Picsum (demo)',
  c.id,
  'डेस्क टीम',
  array['demo', c.slug],
  'published',
  (n = 1 and c.sort_order <= 4),
  (n = 1 and c.sort_order <= 6),
  (n = 2 and c.sort_order <= 3),
  (random() * 5000)::int,
  now() - ((c.sort_order * 3 + n) || ' hours')::interval
from public.news_categories c
cross join generate_series(1, 3) as n
where c.show_on_home
on conflict (slug) do nothing;

insert into public.news_videos (title, youtube_id, show_name, sort_order) values
  ('नमूना वीडियो 1', 'dQw4w9WgXcQ', 'खास रिपोर्ट', 1),
  ('नमूना वीडियो 2', 'jNQXAC9IVRw', 'चर्चा',       2),
  ('नमूना वीडियो 3', '9bZkp7q19f0', 'किस्सा',      3);
