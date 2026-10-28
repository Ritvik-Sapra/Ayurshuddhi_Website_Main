-- Shared rate-limit counters for the website's public forms and sign-in.
--
-- Run once in the Supabase SQL editor (Database > SQL Editor). Not applied by the app.
--
-- Replaces the in-memory counter in apps/web (it reset on every cold start and was not shared
-- between Vercel instances). One row per (key, fixed time window); the app bumps the row with one
-- atomic upsert (apps/web/src/backend/services/rateLimit.ts):
--
--   insert into rate_limits (key, window_start, count)
--   select k, to_timestamp(floor(extract(epoch from now()) / :window_seconds) * :window_seconds), 1
--   from (values (:key1), (:key2)) as t(k)
--   on conflict (key, window_start) do update set count = rate_limits.count + 1
--   returning count;
--
-- A caller is over its limit when the returned count is above its max. Keys are
-- "<scope>:<sha-256 of the IP or email>", so no address or IP is readable here.

begin;

create table if not exists public.rate_limits (
  key          text        not null,
  window_start timestamptz not null,
  count        integer     not null default 1,
  primary key (key, window_start),
  constraint rate_limits_key_check check (char_length(key) <= 200),
  constraint rate_limits_count_check check (count >= 1)
);

-- Used by the cleanup below.
create index if not exists idx_rate_limits_window on public.rate_limits (window_start);

-- Row level security on with no policy, and no grants: the Data API (anon and authenticated
-- roles) can neither read nor write counters. The website's server connects directly.
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

commit;

-- Old windows are never read again (the longest window is one hour). To delete them every 15
-- minutes (pg_cron is already installed on this project), run this once as well:
--
-- select cron.schedule(
--   'rate-limits-cleanup',
--   '*/15 * * * *',
--   $$ delete from public.rate_limits where window_start < now() - interval '1 day' $$
-- );
--
-- To stop it later:  select cron.unschedule('rate-limits-cleanup');
