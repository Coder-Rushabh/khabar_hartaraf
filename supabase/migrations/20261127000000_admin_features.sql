-- =====================================================================
-- Admin features (developer brief p.7):
--   status flow + reporter role, edit history, SEO fields, pinning & ordering,
--   corrections/update notes, media library, static pages, menus, ad slots,
--   redirects with 301/302, robots.txt and tracking codes.
-- Cloud: run after 20261126000000_url_structure.sql.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Roles: reporter (write + submit for review) < editor (publish) < admin
-- ---------------------------------------------------------------------
alter table public.news_profiles drop constraint if exists news_profiles_role_check;
alter table public.news_profiles add constraint news_profiles_role_check
  check (role in ('admin', 'editor', 'reporter'));

create or replace function public.news_can_publish()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.news_profiles where id = auth.uid() and role in ('admin', 'editor'));
$$;

create or replace function public.news_add_staff(p_email text, p_role text default 'editor')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid; v_email text; v_name text;
begin
  if not public.news_is_admin() then raise exception 'only news admins can add staff'; end if;
  if p_role not in ('admin', 'editor', 'reporter') then raise exception 'invalid role %', p_role; end if;
  select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1))
    into v_id, v_email, v_name
    from auth.users u where lower(u.email) = lower(trim(p_email)) limit 1;
  if v_id is null then raise exception 'no account found for %', p_email; end if;
  insert into public.news_profiles (id, email, full_name, role) values (v_id, v_email, v_name, p_role)
  on conflict (id) do update set role = excluded.role;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Status flow: draft → review → scheduled / published → unpublished
-- "scheduled" goes live by itself once published_at has passed.
-- ---------------------------------------------------------------------
alter table public.news_articles drop constraint if exists news_articles_status_check;
alter table public.news_articles add constraint news_articles_status_check
  check (status in ('draft', 'review', 'scheduled', 'published', 'unpublished'));

drop policy if exists "news_articles: public reads published" on public.news_articles;
create policy "news_articles: public reads published" on public.news_articles
  for select using (
    (status in ('published', 'scheduled') and published_at <= now()) or public.news_is_staff()
  );

create or replace function public.news_increment_views(article_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.news_articles set views = views + 1
   where id = article_id and status in ('published', 'scheduled') and published_at <= now();
$$;

-- Reporters may only create/edit drafts and submit them for review.
create or replace function public.news_guard_article_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.news_can_publish() then
    return new; -- SQL editor / service role / editors & admins
  end if;
  if tg_op = 'UPDATE' and old.status not in ('draft', 'review') then
    raise exception 'Reporters can only edit drafts and stories in review';
  end if;
  if new.status not in ('draft', 'review') then
    raise exception 'Reporters can save drafts or submit for review, but not publish';
  end if;
  return new;
end;
$$;

drop trigger if exists news_articles_guard_status on public.news_articles;
create trigger news_articles_guard_status
  before insert or update on public.news_articles
  for each row execute function public.news_guard_article_status();

-- ---------------------------------------------------------------------
-- New article fields: SEO, social image, pinning, homepage order
-- ---------------------------------------------------------------------
alter table public.news_articles add column if not exists canonical_url text;
alter table public.news_articles add column if not exists og_image_url text;
alter table public.news_articles add column if not exists is_pinned boolean not null default false;  -- top of its category page
alter table public.news_articles add column if not exists featured_rank int;                         -- order of homepage top stories

drop trigger if exists news_articles_touch_updated_at on public.news_articles;
create trigger news_articles_touch_updated_at
  before update of title, slug, excerpt, content, cover_image_url, image_credit, image_caption,
                   category_id, author_name, tags, status, is_lead, is_featured, is_breaking,
                   is_special, is_pinned, seo_title, seo_description, canonical_url, og_image_url, published_at
  on public.news_articles
  for each row execute function public.news_touch_updated_at();

-- Homepage block order (separate from menu order)
alter table public.news_categories add column if not exists home_sort int;
update public.news_categories set home_sort = sort_order where home_sort is null;
alter table public.news_categories alter column home_sort set default 0;

-- ---------------------------------------------------------------------
-- Edit history: a snapshot of every editorial save, with who and when
-- ---------------------------------------------------------------------
create table if not exists public.news_article_revisions (
  id          bigint generated always as identity primary key,
  article_id  uuid not null references public.news_articles (id) on delete cascade,
  snapshot    jsonb not null,
  edited_by   uuid references auth.users (id) on delete set null,
  editor_name text,
  created_at  timestamptz not null default now()
);
create index if not exists news_article_revisions_article_idx on public.news_article_revisions (article_id, created_at desc);

create or replace function public.news_record_revision()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.news_article_revisions (article_id, snapshot, edited_by, editor_name)
  values (
    new.id,
    to_jsonb(new) - 'views',
    auth.uid(),
    (select coalesce(full_name, email) from public.news_profiles where id = auth.uid())
  );
  return new;
end;
$$;

drop trigger if exists news_articles_revision on public.news_articles;
create trigger news_articles_revision
  after insert or update of title, slug, excerpt, content, cover_image_url, image_credit, image_caption,
                            category_id, author_name, tags, status, is_lead, is_featured, is_breaking,
                            is_special, is_pinned, seo_title, seo_description, canonical_url, og_image_url, published_at
  on public.news_articles
  for each row execute function public.news_record_revision();

-- Baseline revision for stories that existed before history was switched on
insert into public.news_article_revisions (article_id, snapshot, editor_name, created_at)
select a.id, to_jsonb(a) - 'views', 'Before history', a.updated_at
  from public.news_articles a
 where not exists (select 1 from public.news_article_revisions r where r.article_id = a.id);

alter table public.news_article_revisions enable row level security;
drop policy if exists "news_revisions: staff read" on public.news_article_revisions;
create policy "news_revisions: staff read" on public.news_article_revisions
  for select to authenticated using (public.news_is_staff());
grant select on public.news_article_revisions to authenticated;

-- ---------------------------------------------------------------------
-- Corrections and update notes shown on the article
-- ---------------------------------------------------------------------
create table if not exists public.news_article_notes (
  id          uuid primary key default gen_random_uuid(),
  article_id  uuid not null references public.news_articles (id) on delete cascade,
  kind        text not null check (kind in ('update', 'correction')),
  body        text not null,
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists news_article_notes_article_idx on public.news_article_notes (article_id, created_at desc);

alter table public.news_article_notes enable row level security;
drop policy if exists "news_notes: public read" on public.news_article_notes;
create policy "news_notes: public read" on public.news_article_notes for select using (true);
drop policy if exists "news_notes: editors write" on public.news_article_notes;
create policy "news_notes: editors write" on public.news_article_notes
  for all to authenticated using (public.news_can_publish()) with check (public.news_can_publish());
grant select on public.news_article_notes to anon, authenticated;
grant insert, update, delete on public.news_article_notes to authenticated;

-- ---------------------------------------------------------------------
-- Media library
-- ---------------------------------------------------------------------
create table if not exists public.news_media (
  id          uuid primary key default gen_random_uuid(),
  url         text not null,
  path        text not null,
  file_name   text,
  alt         text,
  caption     text,
  credit      text,
  width       int,
  height      int,
  bytes       int,
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists news_media_created_idx on public.news_media (created_at desc);

alter table public.news_media enable row level security;
drop policy if exists "news_media: staff all" on public.news_media;
create policy "news_media: staff all" on public.news_media
  for all to authenticated using (public.news_is_staff()) with check (public.news_is_staff());
grant select, insert, update, delete on public.news_media to authenticated;

-- ---------------------------------------------------------------------
-- Static pages (about, contact, … and any custom page at /<slug>)
-- ---------------------------------------------------------------------
create table if not exists public.news_pages (
  slug             text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title            text not null,
  body             text not null default '',
  seo_description  text,
  is_published     boolean not null default true,
  updated_at       timestamptz not null default now()
);
alter table public.news_pages enable row level security;
drop policy if exists "news_pages: public read" on public.news_pages;
create policy "news_pages: public read" on public.news_pages for select using (is_published or public.news_is_staff());
drop policy if exists "news_pages: editors write" on public.news_pages;
create policy "news_pages: editors write" on public.news_pages
  for all to authenticated using (public.news_can_publish()) with check (public.news_can_publish());
grant select on public.news_pages to anon, authenticated;
grant insert, update, delete on public.news_pages to authenticated;

-- ---------------------------------------------------------------------
-- Menus (header / footer)
-- ---------------------------------------------------------------------
create table if not exists public.news_menu_items (
  id          uuid primary key default gen_random_uuid(),
  menu        text not null check (menu in ('header', 'footer')),
  label       text not null,
  url         text not null,
  sort_order  int not null default 0,
  new_tab     boolean not null default false
);
alter table public.news_menu_items enable row level security;
drop policy if exists "news_menu: public read" on public.news_menu_items;
create policy "news_menu: public read" on public.news_menu_items for select using (true);
drop policy if exists "news_menu: editors write" on public.news_menu_items;
create policy "news_menu: editors write" on public.news_menu_items
  for all to authenticated using (public.news_can_publish()) with check (public.news_can_publish());
grant select on public.news_menu_items to anon, authenticated;
grant insert, update, delete on public.news_menu_items to authenticated;

-- ---------------------------------------------------------------------
-- Ad slots (fixed-size placeholders until code is pasted in)
-- ---------------------------------------------------------------------
create table if not exists public.news_ad_slots (
  key         text primary key,
  name        text not null,
  size_hint   text,
  code        text,
  is_active   boolean not null default false,
  updated_at  timestamptz not null default now()
);
insert into public.news_ad_slots (key, name, size_hint) values
  ('home_top',         'Homepage – below top stories', '728×90 / 320×100'),
  ('home_sidebar',     'Homepage – sidebar',           '300×600'),
  ('home_inline',      'Homepage – between sections (mobile)', '300×250'),
  ('article_sidebar',  'Article – sidebar',            '300×250'),
  ('article_inline',   'Article – after the story',    '300×250 / 728×90'),
  ('category_sidebar', 'Category – sidebar',           '300×600')
on conflict (key) do nothing;

alter table public.news_ad_slots enable row level security;
drop policy if exists "news_ads: public read" on public.news_ad_slots;
create policy "news_ads: public read" on public.news_ad_slots for select using (true);
drop policy if exists "news_ads: admin write" on public.news_ad_slots;
create policy "news_ads: admin write" on public.news_ad_slots
  for all to authenticated using (public.news_is_admin()) with check (public.news_is_admin());
grant select on public.news_ad_slots to anon, authenticated;
grant insert, update, delete on public.news_ad_slots to authenticated;

-- ---------------------------------------------------------------------
-- Redirects: choose 301 (permanent) or 302 (temporary)
-- ---------------------------------------------------------------------
alter table public.news_redirects add column if not exists status_code int not null default 301;
alter table public.news_redirects drop constraint if exists news_redirects_status_code_check;
alter table public.news_redirects add constraint news_redirects_status_code_check check (status_code in (301, 302));

-- ---------------------------------------------------------------------
-- Site settings: robots.txt and tracking codes
-- ---------------------------------------------------------------------
alter table public.news_site_settings add column if not exists robots_block_all boolean not null default false;
alter table public.news_site_settings add column if not exists robots_extra text;
alter table public.news_site_settings add column if not exists ga_measurement_id text;
alter table public.news_site_settings add column if not exists head_code text;

-- ---------------------------------------------------------------------
-- Tighten writes: reporters write stories only; site structure needs editor/admin
-- ---------------------------------------------------------------------
drop policy if exists "news_categories: staff write" on public.news_categories;
create policy "news_categories: editors write" on public.news_categories
  for all to authenticated using (public.news_can_publish()) with check (public.news_can_publish());

drop policy if exists "news_videos: staff write" on public.news_videos;
create policy "news_videos: editors write" on public.news_videos
  for all to authenticated using (public.news_can_publish()) with check (public.news_can_publish());

drop policy if exists "news_redirects: staff write" on public.news_redirects;
create policy "news_redirects: editors write" on public.news_redirects
  for all to authenticated using (public.news_can_publish()) with check (public.news_can_publish());

-- ---------------------------------------------------------------------
-- Trust signals (SEO brief, E-E-A-T): shown on Contact/About and in Organization schema
-- ---------------------------------------------------------------------
alter table public.news_site_settings add column if not exists org_legal_name text;
alter table public.news_site_settings add column if not exists org_address text;
alter table public.news_site_settings add column if not exists org_phone text;

-- ---------------------------------------------------------------------
-- Legal & trust (brief §11): founding year, grievance officer, registration
-- ---------------------------------------------------------------------
alter table public.news_site_settings add column if not exists org_founded text;
alter table public.news_site_settings add column if not exists grievance_officer text;
alter table public.news_site_settings add column if not exists grievance_email text;
alter table public.news_site_settings add column if not exists registration_details text;

-- Contact form messages (anyone can send; only news admins/editors can read)
create table if not exists public.news_contact_messages (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 120),
  email       text not null check (char_length(email) between 3 and 200),
  phone       text check (phone is null or char_length(phone) <= 30),
  topic       text not null default 'general' check (topic in ('general', 'news-tip', 'correction', 'grievance', 'advertising', 'careers')),
  message     text not null check (char_length(message) between 5 and 5000),
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);
alter table public.news_contact_messages enable row level security;
drop policy if exists "news_contact: anyone can send" on public.news_contact_messages;
create policy "news_contact: anyone can send" on public.news_contact_messages
  for insert to anon, authenticated with check (is_read = false);
drop policy if exists "news_contact: editors read" on public.news_contact_messages;
create policy "news_contact: editors read" on public.news_contact_messages
  for select to authenticated using (public.news_can_publish());
drop policy if exists "news_contact: editors update" on public.news_contact_messages;
create policy "news_contact: editors update" on public.news_contact_messages
  for update to authenticated using (public.news_can_publish()) with check (public.news_can_publish());
drop policy if exists "news_contact: admin delete" on public.news_contact_messages;
create policy "news_contact: admin delete" on public.news_contact_messages
  for delete to authenticated using (public.news_is_admin());
grant insert on public.news_contact_messages to anon, authenticated;
grant select, update, delete on public.news_contact_messages to authenticated;
