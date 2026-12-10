-- =====================================================================
-- Fix misspelled website tag slugs (made by the old Hindi transliteration,
-- e.g. सुप्रीम कोर्ट → suprim-kort) and apply the tag-slug rule in
-- src/lib/slug.ts: established English spelling for people, places,
-- organisations and English words; one topic per tag, never a phrase.
--
--   * Renames each tag on every story (duplicates collapse, order kept).
--   * 301-redirects the old /topic/<slug> page to the new one, and re-points
--     any older redirect so there are no chains.
--   * Gives the new tags proper Hindi names (if the tags table exists and the
--     name is still the automatic one) and removes the old tag rows.
--   * Stories keep their "updated" time: a tag fix is not a story update.
--
-- Safe to run more than once, before or after 20261207000000_avif_and_tags.sql.
-- =====================================================================

alter table public.news_articles disable trigger news_articles_touch_updated_at;

-- "tranp-modi-phain" (Trump: "big Modi fan") is two topics: Donald Trump and Narendra Modi.
update public.news_articles
set tags = array_append(tags, 'narendra-modi')
where 'tranp-modi-phain' = any(tags) and not ('narendra-modi' = any(tags));

do $$
declare
  r record;
  has_tags boolean := to_regclass('public.news_tags') is not null;
begin
  for r in
    select * from (values
      ('thiruparanakundram',       'thiruparankundram'),
      ('dipathun',                 'deepathoon'),
      ('kartigai-dipam',           'karthigai-deepam'),
      ('suprim-kort',              'supreme-court'),
      ('tamilanadu',               'tamil-nadu'),
      ('madras-hai-kort',          'madras-high-court'),
      ('tranp-modi-phain',         'donald-trump'),
      ('tranp-ded-ikonami',        'donald-trump'),
      ('bharat-ki-arthavyavastha', 'indian-economy'),
      ('bharat-amerika-tred-dil',  'india-america-trade-deal')
    ) as v(old_slug, new_slug)
  loop
    perform public.news_rename_tag(r.old_slug, r.new_slug);

    update public.news_redirects set to_path = '/topic/' || r.new_slug where to_path = '/topic/' || r.old_slug;
    delete from public.news_redirects where from_path = '/topic/' || r.new_slug;
    insert into public.news_redirects (from_path, to_path, status_code)
    values ('/topic/' || r.old_slug, '/topic/' || r.new_slug, 301)
    on conflict (from_path) do update set to_path = excluded.to_path, status_code = 301;

    if has_tags then
      execute 'delete from public.news_tags where slug = $1' using r.old_slug;
    end if;
  end loop;

  if has_tags then
    -- Hindi display names, unless an editor has already named the tag.
    execute $sql$
      insert into public.news_tags (slug, name)
      select slug, name from (values
        ('thiruparankundram',   'थिरुपरनकुंद्रम'),
        ('deepathoon',          'दीपथून'),
        ('karthigai-deepam',    'कार्तिगई दीपम'),
        ('supreme-court',       'सुप्रीम कोर्ट'),
        ('tamil-nadu',          'तमिलनाडु'),
        ('madurai',             'मदुरै'),
        ('madras-high-court',   'मद्रास हाई कोर्ट'),
        ('donald-trump',        'डोनाल्ड ट्रंप'),
        ('narendra-modi',       'नरेंद्र मोदी'),
        ('indian-economy',      'भारतीय अर्थव्यवस्था'),
        ('india-america-trade-deal', 'भारत-अमेरिका ट्रेड डील')
      ) as v(slug, name)
      where not exists (
        select 1 from public.news_tags t
        where lower(regexp_replace(btrim(t.name), '\s+', ' ', 'g')) = lower(v.name) and t.slug <> v.slug
      )
      on conflict (slug) do update set name = excluded.name, updated_at = now()
      where public.news_tags.name = initcap(replace(public.news_tags.slug, '-', ' '))
    $sql$;
  end if;
end $$;

alter table public.news_articles enable trigger news_articles_touch_updated_at;
