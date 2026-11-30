-- =====================================================================
-- Performance: indexes for the hot read paths + set-based tag edits
--
-- Cloud: run this file in Dashboard → SQL Editor. Safe to run twice.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------

-- Every public list filters to live stories (status in published/scheduled,
-- published_at <= now()) and sorts newest first: latest, read-next, sitemaps,
-- RSS, trending window. A partial index matches that shape exactly.
create index if not exists news_articles_live_published_idx
  on public.news_articles (published_at desc)
  where status in ('published', 'scheduled');

-- Author pages (and the FK, so deleting a user doesn't scan articles).
create index if not exists news_articles_author_idx
  on public.news_articles (author_id, published_at desc);

-- Homepage blocks: few rows carry each flag, so tiny partial indexes.
create index if not exists news_articles_featured_idx
  on public.news_articles (featured_rank, published_at desc) where is_featured;
create index if not exists news_articles_breaking_idx
  on public.news_articles (published_at desc) where is_breaking;
create index if not exists news_articles_special_idx
  on public.news_articles (published_at desc) where is_special;
create index if not exists news_articles_lead_idx
  on public.news_articles (published_at desc) where is_lead;

-- Category pages: pinned stories first, then newest.
create index if not exists news_articles_category_pinned_idx
  on public.news_articles (category_id, is_pinned desc, published_at desc);

-- Admin → All stories is sorted by last edit.
create index if not exists news_articles_updated_idx
  on public.news_articles (updated_at desc);

-- Admin → Inbox.
create index if not exists news_contact_messages_created_idx
  on public.news_contact_messages (created_at desc);

-- ---------------------------------------------------------------------
-- Tag rename / delete in one statement (was one UPDATE per story).
-- security invoker: row-level security still decides who may edit.
-- ---------------------------------------------------------------------
create or replace function public.news_rename_tag(p_from text, p_to text)
returns int
language sql
security invoker
set search_path = public
as $$
  with changed as (
    update public.news_articles a
    set tags = (
      -- replace, then de-duplicate while keeping the original order
      select coalesce(array_agg(t order by first_pos), '{}')
      from (
        select t, min(pos) as first_pos
        from unnest(array_replace(a.tags, p_from, p_to)) with ordinality as u(t, pos)
        group by t
      ) d
    )
    where a.tags @> array[p_from]
    returning 1
  )
  select count(*)::int from changed;
$$;

create or replace function public.news_delete_tag(p_tag text)
returns int
language sql
security invoker
set search_path = public
as $$
  with changed as (
    update public.news_articles
    set tags = array_remove(tags, p_tag)
    where tags @> array[p_tag]
    returning 1
  )
  select count(*)::int from changed;
$$;

revoke all on function public.news_rename_tag(text, text) from public, anon;
revoke all on function public.news_delete_tag(text) from public, anon;
grant execute on function public.news_rename_tag(text, text) to authenticated;
grant execute on function public.news_delete_tag(text) to authenticated;
