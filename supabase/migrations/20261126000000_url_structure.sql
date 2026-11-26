-- =====================================================================
-- URL structure (developer brief): sub-categories, authors, video pages,
-- permanent redirects, and Roman lowercase-hyphen slugs.
-- Cloud: run this file in Dashboard → SQL Editor after the initial schema.
-- =====================================================================

-- Slug format: lowercase a–z / 0–9 words joined by single hyphens.
-- NOT VALID = only enforced for new/changed rows, existing rows are left alone.

-- ---------------------------------------------------------------------
-- Sub-categories: /india/uttar-pradesh
-- ---------------------------------------------------------------------
alter table public.news_categories
  add column if not exists parent_id uuid references public.news_categories (id) on delete set null;

create index if not exists news_categories_parent_idx on public.news_categories (parent_id);

alter table public.news_categories drop constraint if exists news_categories_slug_format;
alter table public.news_categories add constraint news_categories_slug_format
  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$') not valid;

alter table public.news_categories drop constraint if exists news_categories_not_own_parent;
alter table public.news_categories add constraint news_categories_not_own_parent
  check (parent_id is null or parent_id <> id);

-- ---------------------------------------------------------------------
-- Articles: Roman slugs
-- ---------------------------------------------------------------------
alter table public.news_articles drop constraint if exists news_articles_slug_format;
alter table public.news_articles add constraint news_articles_slug_format
  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$') not valid;

-- ---------------------------------------------------------------------
-- Authors: /author/<slug>
-- ---------------------------------------------------------------------
alter table public.news_profiles add column if not exists slug text unique;
alter table public.news_profiles add column if not exists bio text;
alter table public.news_profiles add column if not exists avatar_url text;

alter table public.news_profiles drop constraint if exists news_profiles_slug_format;
alter table public.news_profiles add constraint news_profiles_slug_format
  check (slug is null or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- Public, email-free view of authors (news_profiles itself stays staff-only).
create or replace view public.news_authors
with (security_invoker = false) as
  select id, slug, full_name, bio, avatar_url
    from public.news_profiles
   where slug is not null;

grant select on public.news_authors to anon, authenticated;

-- ---------------------------------------------------------------------
-- Videos: /video/<slug>
-- ---------------------------------------------------------------------
alter table public.news_videos add column if not exists slug text;
alter table public.news_videos add column if not exists description text;

update public.news_videos
   set slug = 'video-' || left(replace(id::text, '-', ''), 8)
 where slug is null;

alter table public.news_videos alter column slug set not null;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'news_videos_slug_key') then
    alter table public.news_videos add constraint news_videos_slug_key unique (slug);
  end if;
end $$;

alter table public.news_videos drop constraint if exists news_videos_slug_format;
alter table public.news_videos add constraint news_videos_slug_format
  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$') not valid;

-- ---------------------------------------------------------------------
-- Permanent redirects: an address never dies after publishing
-- (filled automatically by the admin when a slug changes)
-- ---------------------------------------------------------------------
create table if not exists public.news_redirects (
  from_path   text primary key,
  to_path     text not null,
  created_at  timestamptz not null default now(),
  check (from_path <> to_path)
);

alter table public.news_redirects enable row level security;

drop policy if exists "news_redirects: public read" on public.news_redirects;
create policy "news_redirects: public read" on public.news_redirects
  for select using (true);

drop policy if exists "news_redirects: staff write" on public.news_redirects;
create policy "news_redirects: staff write" on public.news_redirects
  for all to authenticated using (public.news_is_staff()) with check (public.news_is_staff());

grant select on public.news_redirects to anon, authenticated;
grant insert, update, delete on public.news_redirects to authenticated;

-- ---------------------------------------------------------------------
-- UI/UX brief: editor-controlled lead story, image captions,
-- breaking strip on/off switch
-- ---------------------------------------------------------------------
alter table public.news_articles add column if not exists is_lead boolean not null default false;
alter table public.news_articles add column if not exists image_caption text;
alter table public.news_site_settings add column if not exists show_breaking boolean not null default true;

-- the touch trigger should also fire for the new editorial columns
drop trigger if exists news_articles_touch_updated_at on public.news_articles;
create trigger news_articles_touch_updated_at
  before update of title, slug, excerpt, content, cover_image_url, image_credit, image_caption,
                   category_id, author_name, tags, status, is_lead, is_featured, is_breaking,
                   is_special, seo_title, seo_description, published_at
  on public.news_articles
  for each row execute function public.news_touch_updated_at();
