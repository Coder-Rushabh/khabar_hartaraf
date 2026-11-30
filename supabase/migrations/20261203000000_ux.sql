-- =====================================================================
-- UX: blur placeholders, idempotency keys
--
--   * news_image_placeholders — tiny blurred previews (data: URLs, ~200 bytes)
--     keyed by image URL, shown while the real image loads.
--   * idempotency_key on contact messages and stories — a retried submit
--     (flaky mobile network, double tap) returns the first result instead of
--     creating a duplicate.
--
-- Safe to run more than once. The site works before it is run: images load
-- without a blurred preview and duplicate submits aren't caught.
-- =====================================================================

-- ---------------------------------------------------------------- blur placeholders
create table if not exists public.news_image_placeholders (
  url        text primary key,
  data_url   text not null check (length(data_url) < 4000),
  created_at timestamptz not null default now()
);
alter table public.news_image_placeholders enable row level security;

drop policy if exists "news_image_placeholders: public read" on public.news_image_placeholders;
create policy "news_image_placeholders: public read" on public.news_image_placeholders
  for select using (true);

drop policy if exists "news_image_placeholders: staff write" on public.news_image_placeholders;
create policy "news_image_placeholders: staff write" on public.news_image_placeholders
  for insert to authenticated with check (public.news_is_staff());

drop policy if exists "news_image_placeholders: staff update" on public.news_image_placeholders;
create policy "news_image_placeholders: staff update" on public.news_image_placeholders
  for update to authenticated using (public.news_is_staff());

-- ---------------------------------------------------------------- idempotency keys
alter table public.news_contact_messages add column if not exists idempotency_key uuid;
create unique index if not exists news_contact_messages_idempotency_key
  on public.news_contact_messages (idempotency_key) where idempotency_key is not null;

alter table public.news_articles add column if not exists idempotency_key uuid;
create unique index if not exists news_articles_idempotency_key
  on public.news_articles (idempotency_key) where idempotency_key is not null;
