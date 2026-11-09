-- Apply before deploying the web app. The browser-facing roles never read or issue grants.
create table if not exists public.password_recovery_grants (
  user_id uuid primary key,
  token_hash text not null,
  expires_at timestamptz not null
);
alter table public.password_recovery_grants enable row level security;
revoke all on public.password_recovery_grants from public, anon, authenticated;
