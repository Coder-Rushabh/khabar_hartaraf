-- =====================================================================
-- Breaking news headlines, managed in Admin → Homepage.
--
--   * news_breaking_items — short headlines for the homepage's breaking-news
--     ticker (the only breaking strip on the site). Shown in sort_order, then
--     followed by stories marked "Breaking news strip".
--       text        the headline (Hindi)
--       url         optional link: /section/story or https://…
--       is_active   false = hidden but kept
--       expires_at  optional; after it the headline drops off by itself
--
-- Editors and admins can add / edit / remove; everyone can read.
-- Safe to run more than once. The site works before it is run: the ticker
-- shows only stories marked "Breaking".
-- =====================================================================

create table if not exists public.news_breaking_items (
  id          uuid primary key default gen_random_uuid(),
  text        text not null check (char_length(text) between 1 and 300),
  url         text,
  is_active   boolean not null default true,
  sort_order  int not null default 1000,
  expires_at  timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists news_breaking_items_live_idx
  on public.news_breaking_items (sort_order) where is_active;

alter table public.news_breaking_items enable row level security;

drop policy if exists "news_breaking: public read" on public.news_breaking_items;
create policy "news_breaking: public read" on public.news_breaking_items for select using (true);

drop policy if exists "news_breaking: editors write" on public.news_breaking_items;
create policy "news_breaking: editors write" on public.news_breaking_items
  for all to authenticated using (public.news_can_publish()) with check (public.news_can_publish());

grant select on public.news_breaking_items to anon, authenticated;
grant insert, update, delete on public.news_breaking_items to authenticated;
