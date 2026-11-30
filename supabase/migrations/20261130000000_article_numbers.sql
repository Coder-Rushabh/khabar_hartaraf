-- =====================================================================
-- Article numbers for the URL structure  /<post-slug>/<number>
--   e.g. https://khabarhartaraf.in/maharashtra-politics-update/125
--
-- Every story gets a permanent number the first time it goes live
-- (published or scheduled): 1, 2, 3 … in publish order — "story N of the
-- site". Drafts don't use up numbers. Once given, a number never changes,
-- even if the headline, slug or category is edited later.
--
-- Cloud: run this file in Dashboard → SQL Editor. Safe to run twice.
-- =====================================================================

alter table public.news_articles add column if not exists article_no bigint;
create unique index if not exists news_articles_article_no_key on public.news_articles (article_no);

create sequence if not exists public.news_article_no_seq owned by public.news_articles.article_no;

-- Backfill: stories that are (or were) live get 1..N in publish order.
with ordered as (
  select id, row_number() over (order by published_at nulls last, created_at, id) as n
  from public.news_articles
  where article_no is null
    and (status in ('published', 'scheduled') or (status = 'unpublished' and published_at is not null))
)
update public.news_articles a
set article_no = o.n + coalesce((select max(article_no) from public.news_articles), 0)
from ordered o
where a.id = o.id;

-- Continue numbering after the highest number in use.
select setval(
  'public.news_article_no_seq',
  greatest(coalesce((select max(article_no) from public.news_articles), 0), 1),
  (select max(article_no) is not null from public.news_articles)
);

-- Assign on first publish/schedule; never change afterwards.
create or replace function public.news_assign_article_no()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and old.article_no is not null then
    new.article_no := old.article_no;
    return new;
  end if;
  if new.article_no is null and new.status in ('published', 'scheduled') then
    new.article_no := nextval('public.news_article_no_seq');
  end if;
  return new;
end;
$$;

drop trigger if exists news_articles_assign_no on public.news_articles;
create trigger news_articles_assign_no
  before insert or update on public.news_articles
  for each row execute function public.news_assign_article_no();
