-- =====================================================================
-- News Desk: RSS sources → incoming items → editor approval →
-- local worker (Claude Code CLI) researches + rewrites → story "in review".
-- Cloud: run after 20261127000000_admin_features.sql.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Feed sources (managed by editors/admins)
-- ---------------------------------------------------------------------
create table if not exists public.news_feed_sources (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (char_length(name) between 1 and 120),
  url              text not null unique check (url ~* '^https?://'),
  category_id      uuid references public.news_categories (id) on delete set null,
  -- language the rewritten story is written in
  language         text not null default 'hi' check (language in ('hi', 'en', 'mr', 'same')),
  is_active        boolean not null default true,
  last_fetched_at  timestamptz,
  last_error       text,
  created_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Items pulled from the feeds
--   new → approved → processing → drafted
--       ↘ rejected            ↘ failed (can be retried → approved)
-- ---------------------------------------------------------------------
create table if not exists public.news_feed_items (
  id             uuid primary key default gen_random_uuid(),
  source_id      uuid not null references public.news_feed_sources (id) on delete cascade,
  guid           text not null,
  link           text not null,
  title          text not null,
  summary        text,
  image_url      text,
  published_at   timestamptz,
  fetched_at     timestamptz not null default now(),
  status         text not null default 'new'
                 check (status in ('new', 'approved', 'rejected', 'processing', 'drafted', 'failed')),
  approved_by    uuid references auth.users (id) on delete set null,
  approved_at    timestamptz,
  started_at     timestamptz,
  processed_at   timestamptz,
  attempts       int not null default 0,
  error          text,
  article_id     uuid references public.news_articles (id) on delete set null,
  -- private research record: sources used, originality score, cost … (never shown on the site)
  research       jsonb,
  unique (source_id, guid)
);

create index if not exists news_feed_items_status_idx on public.news_feed_items (status, published_at desc nulls last);
create index if not exists news_feed_items_article_idx on public.news_feed_items (article_id);

-- ---------------------------------------------------------------------
-- Row Level Security
--   * sources: staff read, editors write
--   * items:   staff read + update (the worker signs in as a reporter account
--              and only moves items through processing → drafted/failed),
--              editors insert (feed fetch) and delete
-- ---------------------------------------------------------------------
alter table public.news_feed_sources enable row level security;
alter table public.news_feed_items   enable row level security;

drop policy if exists "news_feed_sources: staff read" on public.news_feed_sources;
create policy "news_feed_sources: staff read" on public.news_feed_sources
  for select to authenticated using (public.news_is_staff());

drop policy if exists "news_feed_sources: editors write" on public.news_feed_sources;
create policy "news_feed_sources: editors write" on public.news_feed_sources
  for all to authenticated using (public.news_can_publish()) with check (public.news_can_publish());

drop policy if exists "news_feed_items: staff read" on public.news_feed_items;
create policy "news_feed_items: staff read" on public.news_feed_items
  for select to authenticated using (public.news_is_staff());

drop policy if exists "news_feed_items: staff update" on public.news_feed_items;
create policy "news_feed_items: staff update" on public.news_feed_items
  for update to authenticated using (public.news_is_staff()) with check (public.news_is_staff());

drop policy if exists "news_feed_items: editors insert" on public.news_feed_items;
create policy "news_feed_items: editors insert" on public.news_feed_items
  for insert to authenticated with check (public.news_can_publish());

drop policy if exists "news_feed_items: editors delete" on public.news_feed_items;
create policy "news_feed_items: editors delete" on public.news_feed_items
  for delete to authenticated using (public.news_can_publish());

-- Reporters (incl. the worker account) may not approve or reject items themselves:
-- only editors/admins can move an item into 'approved' from 'new'/'rejected', or reject it.
create or replace function public.news_guard_feed_item()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.news_can_publish() then
    return new;
  end if;
  if new.status is distinct from old.status then
    if not (
      (old.status = 'approved'   and new.status = 'processing') or
      (old.status = 'processing' and new.status in ('drafted', 'failed', 'approved'))
    ) then
      raise exception 'Only editors can approve or reject News Desk items';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists news_feed_items_guard on public.news_feed_items;
create trigger news_feed_items_guard
  before update on public.news_feed_items
  for each row execute function public.news_guard_feed_item();

grant select, insert, update, delete on public.news_feed_sources to authenticated;
grant select, insert, update, delete on public.news_feed_items to authenticated;
