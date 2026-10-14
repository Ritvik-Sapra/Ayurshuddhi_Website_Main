-- Create a profile only once the email is proven.
--
-- Run once in the Supabase SQL editor (Database > SQL Editor). Not applied by the app.
--
-- Before: on_auth_user_created made a public.profiles row for EVERY new auth user, including
-- email sign-ups nobody confirmed (junk addresses). After: the profile is created when the account
-- is confirmed, either at insert (Google sign-in: the email is already verified) or later, when
-- the confirmation link sets email_confirmed_at. Unconfirmed sign-ups keep only their (small)
-- auth.users row, which docs/sql/purge-unconfirmed-signups.sql removes.
--
-- The app does not depend on the row existing early: getCurrentMember() recreates a missing
-- profile on first use (src/backend/services/profile.ts).

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Accounts that are already confirmed when they are created (Google).
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  when (new.email_confirmed_at is not null)
  execute function public.handle_new_user();

-- Email sign-ups, at the moment the confirmation link is used.
drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.handle_new_user();

-- Remove the profiles that were already created for unconfirmed sign-ups.
delete from public.profiles p
using auth.users u
where u.id = p.id
  and u.email_confirmed_at is null
  and u.last_sign_in_at is null;
