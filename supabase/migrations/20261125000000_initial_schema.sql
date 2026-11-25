-- =====================================================================
-- खबर हरतरफ — Supabase schema
--
-- Designed to live in a Supabase project SHARED with another app:
--   * every table / function / policy / bucket is prefixed with "news"
--   * no trigger on auth.users — other app's users get nothing automatically
--   * news staff = rows in news_profiles (added by a news admin, by email)
--
-- Cloud: paste this whole file into Dashboard → SQL Editor → Run, then seed.sql.
-- Local: applied automatically by `npm run db:start` / `npm run db:reset`.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Staff profiles (only news admins/editors have a row here)
-- ---------------------------------------------------------------------
create table if not exists public.news_profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  role        text not null default 'editor' check (role in ('admin', 'editor')),
  created_at  timestamptz not null default now()
);

create or replace function public.news_is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.news_profiles where id = auth.uid());
$$;

create or replace function public.news_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.news_profiles where id = auth.uid() and role = 'admin');
$$;

-- A news admin grants news access to an existing login (from either app) by email.
create or replace function public.news_add_staff(p_email text, p_role text default 'editor')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_email text;
  v_name text;
begin
  if not public.news_is_admin() then
    raise exception 'only news admins can add staff';
  end if;
  if p_role not in ('admin', 'editor') then
    raise exception 'invalid role %', p_role;
  end if;

  select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1))
    into v_id, v_email, v_name
    from auth.users u
   where lower(u.email) = lower(trim(p_email))
   limit 1;

  if v_id is null then
    raise exception 'no account found for %', p_email;
  end if;

  insert into public.news_profiles (id, email, full_name, role)
  values (v_id, v_email, v_name, p_role)
  on conflict (id) do update set role = excluded.role;
  return v_id;
end;
$$;

revoke all on function public.news_add_staff(text, text) from public, anon;
grant execute on function public.news_add_staff(text, text) to authenticated;

-- ---------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------
create table if not exists public.news_categories (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  slug          text not null unique,
  description   text,
  color         text not null default '#d32f2f',
  sort_order    int  not null default 0,
  show_in_nav   boolean not null default true,
  show_on_home  boolean not null default true,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Articles
-- ---------------------------------------------------------------------
create table if not exists public.news_articles (
  id               uuid primary key default gen_random_uuid(),
  title            text not null,
  slug             text not null unique,
  excerpt          text,
  content          text not null default '',
  cover_image_url  text,
  image_credit     text,
  category_id      uuid references public.news_categories (id) on delete set null,
  author_id        uuid references auth.users (id) on delete set null,
  author_name      text,
  tags             text[] not null default '{}',
  status           text not null default 'draft' check (status in ('draft', 'published')),
  is_featured      boolean not null default false,
  is_breaking      boolean not null default false,
  is_special       boolean not null default false,
  views            bigint not null default 0,
  seo_title        text,
  seo_description  text,
  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists news_articles_status_published_idx on public.news_articles (status, published_at desc);
create index if not exists news_articles_category_idx on public.news_articles (category_id, published_at desc);
create index if not exists news_articles_tags_idx on public.news_articles using gin (tags);

create or replace function public.news_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Only editorial changes bump updated_at (view counts do not).
drop trigger if exists news_articles_touch_updated_at on public.news_articles;
create trigger news_articles_touch_updated_at
  before update of title, slug, excerpt, content, cover_image_url, image_credit,
                   category_id, author_name, tags, status, is_featured, is_breaking,
                   is_special, seo_title, seo_description, published_at
  on public.news_articles
  for each row execute function public.news_touch_updated_at();

-- Public view counter (callable by anonymous visitors, only for published rows)
create or replace function public.news_increment_views(article_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.news_articles
     set views = views + 1
   where id = article_id and status = 'published';
$$;

-- ---------------------------------------------------------------------
-- Videos ("टॉप शोज़")
-- ---------------------------------------------------------------------
create table if not exists public.news_videos (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  youtube_id    text not null,
  show_name     text,
  is_published  boolean not null default true,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Site settings (single row)
-- ---------------------------------------------------------------------
create table if not exists public.news_site_settings (
  id             int primary key default 1 check (id = 1),
  site_name      text not null default 'खबर हरतरफ',
  tagline        text default 'हर खबर, हर तरफ से',
  about          text,
  contact_email  text,
  facebook_url   text,
  instagram_url  text,
  twitter_url    text,
  youtube_url    text,
  whatsapp_url   text,
  telegram_url   text,
  updated_at     timestamptz not null default now()
);

insert into public.news_site_settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.news_profiles      enable row level security;
alter table public.news_categories    enable row level security;
alter table public.news_articles      enable row level security;
alter table public.news_videos        enable row level security;
alter table public.news_site_settings enable row level security;

-- news_profiles: staff see each other; only news admins change/remove roles
drop policy if exists "news_profiles: staff read" on public.news_profiles;
create policy "news_profiles: staff read" on public.news_profiles
  for select to authenticated using (id = auth.uid() or public.news_is_staff());

drop policy if exists "news_profiles: admin update" on public.news_profiles;
create policy "news_profiles: admin update" on public.news_profiles
  for update to authenticated using (public.news_is_admin()) with check (public.news_is_admin());

drop policy if exists "news_profiles: admin delete" on public.news_profiles;
create policy "news_profiles: admin delete" on public.news_profiles
  for delete to authenticated using (public.news_is_admin() and id <> auth.uid());

-- news_categories
drop policy if exists "news_categories: public read" on public.news_categories;
create policy "news_categories: public read" on public.news_categories
  for select using (true);

drop policy if exists "news_categories: staff write" on public.news_categories;
create policy "news_categories: staff write" on public.news_categories
  for all to authenticated using (public.news_is_staff()) with check (public.news_is_staff());

-- news_articles
drop policy if exists "news_articles: public reads published" on public.news_articles;
create policy "news_articles: public reads published" on public.news_articles
  for select using (
    (status = 'published' and published_at <= now()) or public.news_is_staff()
  );

drop policy if exists "news_articles: staff write" on public.news_articles;
create policy "news_articles: staff write" on public.news_articles
  for all to authenticated using (public.news_is_staff()) with check (public.news_is_staff());

-- news_videos
drop policy if exists "news_videos: public read" on public.news_videos;
create policy "news_videos: public read" on public.news_videos
  for select using (is_published or public.news_is_staff());

drop policy if exists "news_videos: staff write" on public.news_videos;
create policy "news_videos: staff write" on public.news_videos
  for all to authenticated using (public.news_is_staff()) with check (public.news_is_staff());

-- news_site_settings
drop policy if exists "news_settings: public read" on public.news_site_settings;
create policy "news_settings: public read" on public.news_site_settings
  for select using (true);

drop policy if exists "news_settings: admin update" on public.news_site_settings;
create policy "news_settings: admin update" on public.news_site_settings
  for update to authenticated using (public.news_is_admin()) with check (public.news_is_admin());

-- Explicit grants (RLS above still decides which rows are visible)
grant usage on schema public to anon, authenticated;
grant select on public.news_categories, public.news_articles, public.news_videos, public.news_site_settings
  to anon, authenticated;
grant insert, update, delete on public.news_categories, public.news_articles, public.news_videos
  to authenticated;
grant update on public.news_site_settings to authenticated;
grant select, update, delete on public.news_profiles to authenticated;
grant execute on function public.news_increment_views(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Storage bucket for news images
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('news-media', 'news-media', true)
on conflict (id) do nothing;

drop policy if exists "news-media: public read" on storage.objects;
create policy "news-media: public read" on storage.objects
  for select using (bucket_id = 'news-media');

drop policy if exists "news-media: staff upload" on storage.objects;
create policy "news-media: staff upload" on storage.objects
  for insert to authenticated with check (bucket_id = 'news-media' and public.news_is_staff());

drop policy if exists "news-media: staff update" on storage.objects;
create policy "news-media: staff update" on storage.objects
  for update to authenticated using (bucket_id = 'news-media' and public.news_is_staff());

drop policy if exists "news-media: staff delete" on storage.objects;
create policy "news-media: staff delete" on storage.objects
  for delete to authenticated using (bucket_id = 'news-media' and public.news_is_staff());

-- ---------------------------------------------------------------------
-- First news admin (run once, with an email that already has a login in this project):
--   insert into public.news_profiles (id, email, full_name, role)
--   select id, email, split_part(email, '@', 1), 'admin' from auth.users where email = 'you@example.com';
-- ---------------------------------------------------------------------
