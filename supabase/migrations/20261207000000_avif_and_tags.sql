-- =====================================================================
-- AVIF image converter + website tags (separate from social hashtags).
--
--   * news_site_settings.avif_*  — converter settings (Admin → Media library):
--       avif_enabled  convert new uploads automatically
--       avif_quality  30–90 (sharp AVIF quality; ~50–60 looks like JPEG 80–85)
--       avif_effort   0–9  (higher = smaller files, slower to convert)
--   * news_image_variants — pre-made AVIF copies of an image at several widths,
--       keyed by the original image URL (the WebP/JPEG original stays as the
--       fallback and as the social/Discover share image). Public read so pages
--       can serve them; staff write.
--   * news_tags — one row per website tag: display name (Hindi or English),
--       unique URL slug, SEO title/description and index control for its
--       /topic/<slug> page. Stories still list tag slugs in news_articles.tags;
--       a trigger makes sure every slug used on a story has a row here.
--   * news_articles.social_hashtags — social-media hashtags for share captions
--       only. Never shown on the website and never linked to website tags.
--
-- Safe to run more than once. The site works before it is run: images are
-- served without stored AVIF copies, tags show their slug, and the new
-- settings and fields can't be saved.
-- =====================================================================

-- ---------------------------------------------------------------- AVIF settings
alter table public.news_site_settings add column if not exists avif_enabled boolean not null default true;
alter table public.news_site_settings add column if not exists avif_quality int not null default 55;
alter table public.news_site_settings add column if not exists avif_effort int not null default 4;
do $$ begin
  alter table public.news_site_settings add constraint news_site_settings_avif_quality_chk check (avif_quality between 30 and 90);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.news_site_settings add constraint news_site_settings_avif_effort_chk check (avif_effort between 0 and 9);
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------- AVIF copies
create table if not exists public.news_image_variants (
  url           text primary key,                -- the original image URL
  avif          jsonb not null default '[]',     -- [{ "w": 828, "url": "...", "path": "...", "bytes": 41234 }]
  quality       int not null,
  effort        int not null,
  source_bytes  int,
  avif_bytes    int,                             -- size of the largest AVIF copy
  updated_at    timestamptz not null default now()
);
alter table public.news_image_variants enable row level security;

drop policy if exists "news_image_variants: public read" on public.news_image_variants;
create policy "news_image_variants: public read" on public.news_image_variants
  for select using (true);

drop policy if exists "news_image_variants: staff write" on public.news_image_variants;
create policy "news_image_variants: staff write" on public.news_image_variants
  for all to authenticated using (public.news_is_staff()) with check (public.news_is_staff());

grant select on public.news_image_variants to anon, authenticated;
grant insert, update, delete on public.news_image_variants to authenticated;

-- ---------------------------------------------------------------- website tags
create table if not exists public.news_tags (
  slug             text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  name             text not null check (length(btrim(name)) between 1 and 80),
  description      text check (length(description) <= 1000),
  seo_title        text check (length(seo_title) <= 200),
  seo_description  text check (length(seo_description) <= 300),
  -- auto: indexed once the topic page has enough stories; index / noindex: forced.
  index_mode       text not null default 'auto' check (index_mode in ('auto', 'index', 'noindex')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
-- One tag per name, whatever the capitalisation or spacing ("Narendra Modi" = "narendra  modi").
create unique index if not exists news_tags_name_key on public.news_tags (lower(regexp_replace(btrim(name), '\s+', ' ', 'g')));

alter table public.news_tags enable row level security;

drop policy if exists "news_tags: public read" on public.news_tags;
create policy "news_tags: public read" on public.news_tags for select using (true);

-- Any staff member can add a tag while writing; editors and admins manage them.
drop policy if exists "news_tags: staff insert" on public.news_tags;
create policy "news_tags: staff insert" on public.news_tags
  for insert to authenticated with check (public.news_is_staff());
drop policy if exists "news_tags: editors update" on public.news_tags;
create policy "news_tags: editors update" on public.news_tags
  for update to authenticated using (public.news_can_publish()) with check (public.news_can_publish());
drop policy if exists "news_tags: editors delete" on public.news_tags;
create policy "news_tags: editors delete" on public.news_tags
  for delete to authenticated using (public.news_can_publish());

grant select on public.news_tags to anon, authenticated;
grant insert, update, delete on public.news_tags to authenticated;

-- Every tag slug used on a story gets a row (name = the slug in words until an editor sets one).
create or replace function public.news_sync_tags()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.news_tags (slug, name)
  select t, initcap(replace(t, '-', ' '))
  from unnest(coalesce(new.tags, '{}')) as t
  where t ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(t) <= 60
  on conflict do nothing;
  return new;
end;
$$;
revoke all on function public.news_sync_tags() from public, anon;

drop trigger if exists news_articles_sync_tags on public.news_articles;
create trigger news_articles_sync_tags
  after insert or update of tags on public.news_articles
  for each row execute function public.news_sync_tags();

-- Backfill from the stories that already have tags.
insert into public.news_tags (slug, name)
select distinct t, initcap(replace(t, '-', ' '))
from public.news_articles, unnest(tags) as t
where t ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(t) <= 60
on conflict do nothing;

-- ---------------------------------------------------------------- social hashtags
alter table public.news_articles add column if not exists social_hashtags text[] not null default '{}';
