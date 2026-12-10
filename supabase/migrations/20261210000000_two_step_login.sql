-- =====================================================================
-- Two-step login and durable sign-in limits
--
--   * Two-step login (authenticator app codes, Supabase Auth MFA / TOTP).
--     Once a staff member has an authenticator, their staff rights in the
--     DATABASE need a session that passed the code step ("aal2"). Without
--     this, someone with only the password could skip the admin panel and
--     call the API directly with the public key.
--   * Sign-in limits that survive restarts and count across server instances:
--     the login action asks news_login_wait() before every attempt.
--   * Security log: code failures, two-step added / removed.
--
-- Cloud: run this file in Dashboard → SQL Editor. Safe to run twice.
-- Also check Dashboard → Authentication → Multi-Factor: "TOTP (App Authenticator)"
-- must be enabled (it is by default).
--
-- Lost phone: Dashboard → Authentication → Users → the user → delete the
-- factor. They sign in with the password and set up two-step login again.
-- =====================================================================

-- True when this session may use staff rights: either it passed the code step,
-- or the user has no authenticator yet (the app makes admins and editors add one).
create or replace function public.news_mfa_ok()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors f
         where f.user_id = auth.uid() and f.status = 'verified'
      );
$$;
revoke all on function public.news_mfa_ok() from public;
grant execute on function public.news_mfa_ok() to authenticated;

create or replace function public.news_is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.news_profiles where id = auth.uid()) and public.news_mfa_ok();
$$;

create or replace function public.news_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.news_profiles where id = auth.uid() and role = 'admin') and public.news_mfa_ok();
$$;

create or replace function public.news_can_publish()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.news_profiles where id = auth.uid() and role in ('admin', 'editor'))
     and public.news_mfa_ok();
$$;

-- ---------------------------------------------------------------------
-- Security log: more sign-in event kinds
-- ---------------------------------------------------------------------
create or replace function public.news_log_auth_event(p_kind text, p_email text, p_ip text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind not in ('login_failed', 'login_locked', 'login_ok', 'mfa_failed', 'mfa_enrolled', 'mfa_removed') then
    return;
  end if;
  -- Adding / removing two-step login is only logged for the signed-in user themself.
  if p_kind in ('mfa_enrolled', 'mfa_removed') and auth.uid() is null then
    return;
  end if;
  if (select count(*) from public.news_security_events
       where created_at > now() - interval '1 hour' and (kind like 'login_%' or kind like 'mfa_%')) >= 2000 then
    return;
  end if;
  insert into public.news_security_events (kind, actor, email, ip)
  values (p_kind, auth.uid(), left(lower(trim(p_email)), 200), left(p_ip, 64));
end;
$$;
revoke all on function public.news_log_auth_event(text, text, text) from public;
grant execute on function public.news_log_auth_event(text, text, text) to anon, authenticated;

create index if not exists news_security_events_ip_idx on public.news_security_events (ip, created_at desc);

-- ---------------------------------------------------------------------
-- Sign-in limits: seconds to wait before this email / address may try again
-- (0 = go ahead). Wrong passwords and wrong codes both count:
-- 5 per account or 20 per address in 15 minutes.
-- ---------------------------------------------------------------------
create or replace function public.news_login_wait(p_email text, p_ip text)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  with recent as (
    select lower(email) as email, ip, created_at
      from public.news_security_events
     where kind in ('login_failed', 'mfa_failed')
       and created_at > now() - interval '15 minutes'
       and (lower(email) = lower(trim(p_email)) or ip = p_ip)
  ),
  by_email as (
    select created_at from recent where email = lower(trim(p_email))
     order by created_at desc offset 4 limit 1      -- the 5th most recent failure
  ),
  by_ip as (
    select created_at from recent where ip = p_ip
     order by created_at desc offset 19 limit 1     -- the 20th most recent failure
  )
  select greatest(
    0,
    coalesce(ceil(extract(epoch from (select created_at from by_email) + interval '15 minutes' - now()))::int, 0),
    coalesce(ceil(extract(epoch from (select created_at from by_ip) + interval '15 minutes' - now()))::int, 0)
  );
$$;
revoke all on function public.news_login_wait(text, text) from public;
grant execute on function public.news_login_wait(text, text) to anon, authenticated;
