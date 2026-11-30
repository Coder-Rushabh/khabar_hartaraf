-- =====================================================================
-- Security hardening
--   * reporters can no longer delete stories or media (editors+ only)
--   * upload bucket: images only, 5 MB max (enforced by Storage itself)
--   * contact form: database-level flood limits (the form posts with the
--     public key, so the database is the only place a limit can't be skipped)
--   * security event log: failed / locked sign-ins, staff & role changes,
--     changes to site-wide code (tracking code, ad code)
--   * the last admin can't be demoted or removed
--
-- Cloud: run this file in Dashboard → SQL Editor. Safe to run twice.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Stories: staff create & edit; only editors/admins delete
-- (the status guard trigger already stops reporters publishing)
-- ---------------------------------------------------------------------
drop policy if exists "news_articles: staff write" on public.news_articles;
drop policy if exists "news_articles: staff insert" on public.news_articles;
drop policy if exists "news_articles: staff update" on public.news_articles;
drop policy if exists "news_articles: editors delete" on public.news_articles;
create policy "news_articles: staff insert" on public.news_articles
  for insert to authenticated with check (public.news_is_staff());
create policy "news_articles: staff update" on public.news_articles
  for update to authenticated using (public.news_is_staff()) with check (public.news_is_staff());
create policy "news_articles: editors delete" on public.news_articles
  for delete to authenticated using (public.news_can_publish());

-- ---------------------------------------------------------------------
-- Media: staff upload; only editors/admins delete or overwrite files
-- ---------------------------------------------------------------------
update storage.buckets
   set file_size_limit = 5 * 1024 * 1024,
       allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png', 'image/gif', 'image/avif']
 where id = 'news-media';

drop policy if exists "news-media: staff update" on storage.objects;
create policy "news-media: staff update" on storage.objects
  for update to authenticated using (bucket_id = 'news-media' and public.news_can_publish());

drop policy if exists "news-media: staff delete" on storage.objects;
create policy "news-media: staff delete" on storage.objects
  for delete to authenticated using (bucket_id = 'news-media' and public.news_can_publish());

drop policy if exists "news_media: staff all" on public.news_media;
drop policy if exists "news_media: staff read" on public.news_media;
drop policy if exists "news_media: staff insert" on public.news_media;
drop policy if exists "news_media: staff update" on public.news_media;
drop policy if exists "news_media: editors delete" on public.news_media;
create policy "news_media: staff read" on public.news_media
  for select to authenticated using (public.news_is_staff());
create policy "news_media: staff insert" on public.news_media
  for insert to authenticated with check (public.news_is_staff());
create policy "news_media: staff update" on public.news_media
  for update to authenticated using (public.news_is_staff()) with check (public.news_is_staff());
create policy "news_media: editors delete" on public.news_media
  for delete to authenticated using (public.news_can_publish());

-- ---------------------------------------------------------------------
-- Contact form flood limits
-- ---------------------------------------------------------------------
create or replace function public.news_contact_throttle()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.news_contact_messages
       where lower(email) = lower(new.email) and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate_limited: too many messages from this email' using errcode = 'P0001';
  end if;
  if (select count(*) from public.news_contact_messages
       where created_at > now() - interval '10 minutes') >= 50 then
    raise exception 'rate_limited: contact form is busy' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists news_contact_throttle on public.news_contact_messages;
create trigger news_contact_throttle
  before insert on public.news_contact_messages
  for each row execute function public.news_contact_throttle();

-- ---------------------------------------------------------------------
-- Security event log (admins read it in Admin → Security)
-- Nobody can write to it directly; only the functions/triggers below.
-- ---------------------------------------------------------------------
create table if not exists public.news_security_events (
  id          bigint generated always as identity primary key,
  kind        text not null,
  actor       uuid,
  email       text,
  ip          text,
  detail      jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists news_security_events_created_idx on public.news_security_events (created_at desc);
create index if not exists news_security_events_email_idx on public.news_security_events (lower(email), created_at desc);

alter table public.news_security_events enable row level security;
drop policy if exists "news_security_events: admin read" on public.news_security_events;
create policy "news_security_events: admin read" on public.news_security_events
  for select to authenticated using (public.news_is_admin());
revoke all on public.news_security_events from anon, authenticated;
grant select on public.news_security_events to authenticated;

-- Sign-in events, written by the login server action. Anyone can call it (the
-- login page has no session yet), so input is clipped and volume is capped:
-- a flood can add noise to the log but can't grow it without bound.
create or replace function public.news_log_auth_event(p_kind text, p_email text, p_ip text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind not in ('login_failed', 'login_locked', 'login_ok') then
    return;
  end if;
  if (select count(*) from public.news_security_events
       where created_at > now() - interval '1 hour' and kind like 'login_%') >= 2000 then
    return;
  end if;
  insert into public.news_security_events (kind, actor, email, ip)
  values (p_kind, auth.uid(), left(lower(trim(p_email)), 200), left(p_ip, 64));
end;
$$;
revoke all on function public.news_log_auth_event(text, text, text) from public;
grant execute on function public.news_log_auth_event(text, text, text) to anon, authenticated;

-- Staff added / removed / role changed
create or replace function public.news_audit_profiles()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.news_security_events (kind, actor, email, detail)
    values ('staff_added', auth.uid(), new.email, jsonb_build_object('role', new.role));
  elsif tg_op = 'DELETE' then
    insert into public.news_security_events (kind, actor, email, detail)
    values ('staff_removed', auth.uid(), old.email, jsonb_build_object('role', old.role));
  elsif new.role is distinct from old.role then
    insert into public.news_security_events (kind, actor, email, detail)
    values ('role_changed', auth.uid(), new.email, jsonb_build_object('from', old.role, 'to', new.role));
  end if;
  return null;
end;
$$;

drop trigger if exists news_profiles_audit on public.news_profiles;
create trigger news_profiles_audit
  after insert or delete or update of role on public.news_profiles
  for each row execute function public.news_audit_profiles();

-- The site must always keep at least one admin.
create or replace function public.news_keep_last_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.role = 'admin'
     and (tg_op = 'DELETE' or new.role <> 'admin')
     and not exists (select 1 from public.news_profiles where role = 'admin' and id <> old.id) then
    raise exception 'The last admin cannot be removed or demoted. Make someone else admin first.';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists news_profiles_keep_admin on public.news_profiles;
create trigger news_profiles_keep_admin
  before update of role or delete on public.news_profiles
  for each row execute function public.news_keep_last_admin();

-- Code that runs on every page (tracking / custom head code, ad code)
create or replace function public.news_audit_site_code()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_table_name = 'news_site_settings' then
    if new.head_code is distinct from old.head_code
       or new.ga_measurement_id is distinct from old.ga_measurement_id
       or new.robots_block_all is distinct from old.robots_block_all then
      insert into public.news_security_events (kind, actor, detail)
      values ('site_code_changed', auth.uid(), jsonb_build_object(
        'head_code_changed', new.head_code is distinct from old.head_code,
        'ga_measurement_id', new.ga_measurement_id,
        'robots_block_all', new.robots_block_all));
    end if;
  elsif new.code is distinct from old.code or new.is_active is distinct from old.is_active then
    insert into public.news_security_events (kind, actor, detail)
    values ('ad_code_changed', auth.uid(), jsonb_build_object('slot', new.key, 'active', new.is_active));
  end if;
  return null;
end;
$$;

drop trigger if exists news_site_settings_audit on public.news_site_settings;
create trigger news_site_settings_audit
  after update on public.news_site_settings
  for each row execute function public.news_audit_site_code();

drop trigger if exists news_ad_slots_audit on public.news_ad_slots;
create trigger news_ad_slots_audit
  after update on public.news_ad_slots
  for each row execute function public.news_audit_site_code();
