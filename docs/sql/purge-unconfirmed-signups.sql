-- Remove email sign-ups that were never confirmed within 48 hours.
--
-- Run in the Supabase SQL editor. Deleting an auth user also deletes their profile, consent
-- records and booking requests (foreign keys with ON DELETE CASCADE), so nothing is left behind.
-- Confirmed accounts, Google accounts and anyone who has ever signed in are never touched.

delete from auth.users
where email_confirmed_at is null
  and last_sign_in_at is null
  and raw_app_meta_data->>'provider' = 'email'
  and created_at < now() - interval '48 hours';

-- To run that automatically every night at 03:17 (pg_cron is already installed on this project),
-- run this once as well:
--
-- select cron.schedule(
--   'purge-unconfirmed-signups',
--   '17 3 * * *',
--   $$
--     delete from auth.users
--     where email_confirmed_at is null
--       and last_sign_in_at is null
--       and raw_app_meta_data->>'provider' = 'email'
--       and created_at < now() - interval '48 hours'
--   $$
-- );
--
-- To stop it later:  select cron.unschedule('purge-unconfirmed-signups');
