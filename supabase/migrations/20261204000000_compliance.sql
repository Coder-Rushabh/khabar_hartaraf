-- =====================================================================
-- Compliance: AI labels, contact-form consent, data-request topic,
-- data retention limits
--
--   * news_articles.ai_assisted — stories the News Desk wrote with AI are
--     labelled on the site. Set automatically when the desk links a feed item
--     to its story; editors can also tick it in the story form.
--   * news_contact_messages.consent_at — when the sender accepted the privacy
--     policy and terms on the contact form (null = sent before this existed).
--   * new contact topic 'privacy' — data access / correction / deletion requests.
--   * news_purge_expired_data() — deletes personal data past its retention
--     period, run nightly by pg_cron when it is available:
--         contact messages ........ 12 months
--         security / sign-in log .. 180 days (CERT-In asks for 180 days of logs)
--     Change the intervals below and in the privacy policy together.
--
-- Safe to run more than once. The site works before it is run: stories just
-- show no AI label and the contact form saves without consent_at.
-- =====================================================================

-- ---------------------------------------------------------------- AI label
alter table public.news_articles add column if not exists ai_assisted boolean not null default false;

-- Desk-written stories already on the site. ai_assisted isn't one of the columns
-- that bump updated_at or write a revision, so old stories don't look "updated".
update public.news_articles a
   set ai_assisted = true
  from public.news_feed_items f
 where f.article_id = a.id and not a.ai_assisted;

create or replace function public.news_mark_ai_assisted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.article_id is not null and new.article_id is distinct from old.article_id then
    update public.news_articles set ai_assisted = true where id = new.article_id and not ai_assisted;
  end if;
  return new;
end;
$$;
revoke all on function public.news_mark_ai_assisted() from public, anon, authenticated;

drop trigger if exists news_feed_items_mark_ai on public.news_feed_items;
create trigger news_feed_items_mark_ai
  after update of article_id on public.news_feed_items
  for each row execute function public.news_mark_ai_assisted();

-- ---------------------------------------------------------------- contact form
alter table public.news_contact_messages add column if not exists consent_at timestamptz;

alter table public.news_contact_messages drop constraint if exists news_contact_messages_topic_check;
alter table public.news_contact_messages add constraint news_contact_messages_topic_check
  check (topic in ('general', 'news-tip', 'correction', 'grievance', 'advertising', 'careers', 'privacy'));

-- Finding everything one person sent (data access / deletion requests).
create index if not exists news_contact_messages_email_idx on public.news_contact_messages (lower(email));

-- ---------------------------------------------------------------- retention
create or replace function public.news_purge_expired_data()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.news_contact_messages where created_at < now() - interval '12 months';
  delete from public.news_security_events  where created_at < now() - interval '180 days';
end;
$$;
revoke all on function public.news_purge_expired_data() from public, anon, authenticated;

-- Nightly at 03:00 IST (21:30 UTC). pg_cron is available on Supabase; if it
-- can't be enabled here, schedule `select public.news_purge_expired_data();`
-- another way (Dashboard → Integrations → Cron).
do $$
begin
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.schedule('news-purge-expired-data', '30 21 * * *', 'select public.news_purge_expired_data();');
exception when others then
  raise notice 'pg_cron not available (%): schedule news_purge_expired_data() manually', sqlerrm;
end;
$$;

-- Apply the limits once now.
select public.news_purge_expired_data();
