// A throwaway local Postgres for e2e runs (real Postgres 17 binaries from the embedded-postgres
// package), so the app server never touches the real Supabase database. The schema below mirrors
// only the tables the tests exercise; keep it in step with packages/db/src/schema.ts (the real
// tables are created in Supabase SQL). Drizzle inserts name every column of a table, so each
// column there must exist here. Data lives in a temp directory and is deleted on exit.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import postgres from "postgres";

const PORT = Number(process.env.TEST_DB_PORT ?? 54330);

// npm may block install scripts; the platform package's postinstall only restores symlinks to its
// own libraries, so run it here (it skips links that already exist). The package is found the way
// Node resolves it (npm workspaces hoist it to the repo root), not by its exports, which hide
// scripts/.
const platformName = `@embedded-postgres/${process.platform}-${process.arch}`;
const platformPackage = createRequire(import.meta.url)
  .resolve.paths(platformName)
  ?.map((dir) => join(dir, platformName))
  .find((dir) => existsSync(dir));
if (platformPackage && existsSync(join(platformPackage, "scripts/hydrate-symlinks.js"))) {
  execFileSync(process.execPath, ["scripts/hydrate-symlinks.js"], { cwd: platformPackage });
}

const cluster = new EmbeddedPostgres({
  databaseDir: await mkdtemp(join(tmpdir(), "ayurshuddhi-e2e-db-")),
  user: "postgres",
  password: "postgres",
  port: PORT,
  persistent: false,
  onLog: () => {},
});
await cluster.initialise();
await cluster.start();

const sql = postgres(`postgres://postgres:postgres@127.0.0.1:${PORT}/postgres`, {
  max: 1,
  onnotice: () => {},
});
await sql.unsafe(`
  create type consultation_type as enum ('in_person', 'online_video');

  create table profiles (
    id uuid primary key,
    email text,
    full_name text,
    phone text,
    avatar_url text,
    role text not null default 'patient',
    marketing_opt_in boolean not null default false,
    terms_accepted_at timestamptz,
    health_data_consent_at timestamptz,
    deleted_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );

  create table consent_logs (
    id bigint generated always as identity primary key,
    user_id uuid not null references profiles(id) on delete cascade,
    action text not null check (action in ('granted', 'withdrawn')),
    terms_version text not null,
    privacy_version text not null,
    source text not null check (source in ('signup', 'complete_profile', 'profile')),
    created_at timestamptz not null default now()
  );
  create index idx_consent_logs_user on consent_logs (user_id, id desc);
  create function consent_logs_block_update() returns trigger language plpgsql as $$
  begin
    raise exception 'consent_logs is append-only';
  end;
  $$;
  create trigger trg_consent_logs_no_update before update on consent_logs
    for each row execute function consent_logs_block_update();

  create type notification_status as enum ('queued', 'sent', 'failed');
  create table notification_log (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references profiles(id) on delete set null,
    booking_id uuid,
    channel text not null,
    template text not null,
    status notification_status not null default 'queued',
    provider_id text,
    error text,
    created_at timestamptz not null default now(),
    unique (booking_id, channel, template)
  );

  -- Bookings, as in Supabase. The practitioner, service and slot tables carry only what
  -- get_available_slots and the app read.
  create extension btree_gist;
  create type booking_status as enum ('pending_payment', 'confirmed', 'cancelled', 'completed', 'no_show');

  create table practitioners (
    id uuid primary key default gen_random_uuid(),
    profile_id uuid unique references profiles(id) on delete set null,
    name text not null,
    specialization text,
    bio text,
    photo_url text,
    active boolean not null default true,
    created_at timestamptz not null default now()
  );

  create table services (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique,
    name text not null,
    category text,
    description text,
    image_url text,
    duration_minutes integer not null check (duration_minutes > 0),
    price_paise integer not null check (price_paise >= 0),
    consultation_types consultation_type[] not null default '{in_person,online_video}',
    sort_order integer not null default 0,
    active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );

  create table practitioner_services (
    practitioner_id uuid not null references practitioners(id) on delete cascade,
    service_id uuid not null references services(id) on delete cascade,
    primary key (practitioner_id, service_id)
  );

  create table availability_rules (
    id uuid primary key default gen_random_uuid(),
    practitioner_id uuid not null references practitioners(id) on delete cascade,
    weekday smallint not null check (weekday between 0 and 6),
    start_time time not null,
    end_time time not null check (end_time > start_time)
  );

  create table availability_exceptions (
    id uuid primary key default gen_random_uuid(),
    practitioner_id uuid not null references practitioners(id) on delete cascade,
    starts_at timestamptz not null,
    ends_at timestamptz not null check (ends_at > starts_at),
    reason text
  );

  create table bookings (
    id uuid primary key default gen_random_uuid(),
    reference text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
    patient_id uuid references profiles(id) on delete restrict,
    practitioner_id uuid not null references practitioners(id) on delete restrict,
    service_id uuid not null references services(id) on delete restrict,
    starts_at timestamptz not null,
    ends_at timestamptz not null,
    consultation_type consultation_type not null,
    status booking_status not null default 'pending_payment',
    price_paise integer not null check (price_paise >= 0),
    hold_expires_at timestamptz default (now() + interval '15 minutes'),
    meeting_url text,
    notes text check (char_length(notes) <= 500),
    idempotency_key text,
    rescheduled_from uuid references bookings(id) on delete set null,
    cancelled_at timestamptz,
    cancelled_by uuid references profiles(id) on delete set null,
    cancel_reason text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    patient_name text check (char_length(patient_name) between 2 and 120),
    patient_phone text check (char_length(patient_phone) between 10 and 16),
    patient_email text check (char_length(patient_email) <= 254),
    payment_mode text not null default 'pay_at_clinic' check (payment_mode in ('pay_at_clinic', 'online')),
    consent_at timestamptz,
    constraint bookings_check check (ends_at > starts_at),
    constraint bookings_idempotency_key_key unique (idempotency_key),
    constraint bookings_patient_identity_check
      check (patient_id is not null or (patient_name is not null and patient_phone is not null)),
    constraint bookings_cash_not_pending_check
      check (payment_mode = 'online' or status <> 'pending_payment'),
    constraint no_double_booking exclude using gist
      (practitioner_id with =, tstzrange(starts_at, ends_at) with &&)
      where (status <> 'cancelled')
  );
  create index idx_bookings_patient_phone on bookings (patient_phone, starts_at);
  create index idx_bookings_starts_at on bookings (starts_at) where status <> 'cancelled';

  create table audit_logs (
    id bigint generated always as identity primary key,
    actor_id uuid,
    action text not null,
    entity text not null,
    entity_id text,
    metadata jsonb,
    created_at timestamptz not null default now()
  );

  -- Copied from Supabase (public.get_available_slots).
  create function get_available_slots(p_practitioner uuid, p_service uuid, p_date date)
  returns table(starts_at timestamptz, ends_at timestamptz)
  language sql stable as $$
    with svc as (
      select duration_minutes from public.services where id = p_service and active
    ),
    windows as (
      select
        (p_date + r.start_time) at time zone 'Asia/Kolkata' as w_start,
        (p_date + r.end_time)   at time zone 'Asia/Kolkata' as w_end
      from public.availability_rules r
      where r.practitioner_id = p_practitioner
        and r.weekday = extract(dow from p_date)::smallint
    ),
    candidates as (
      select
        s as c_start,
        s + make_interval(mins => svc.duration_minutes) as c_end
      from windows w
      cross join svc
      cross join lateral generate_series(
        w.w_start,
        w.w_end - make_interval(mins => svc.duration_minutes),
        make_interval(mins => svc.duration_minutes)
      ) s
    )
    select c.c_start, c.c_end
    from candidates c
    where c.c_start > now()
      and not exists (
        select 1 from public.bookings b
        where b.practitioner_id = p_practitioner
          and b.status <> 'cancelled'
          and tstzrange(b.starts_at, b.ends_at) && tstzrange(c.c_start, c.c_end)
      )
      and not exists (
        select 1 from public.availability_exceptions e
        where e.practitioner_id = p_practitioner
          and tstzrange(e.starts_at, e.ends_at) && tstzrange(c.c_start, c.c_end)
      )
    order by c.c_start;
  $$;

  -- Two services matching site pages (/ayurveda, /panchakarma), for the /book page tests. Tests
  -- that book for real seed their own practitioner and service (support/db.ts), so parallel
  -- runs never compete for one slot.
  with p as (
    insert into practitioners (name) values ('Test Practitioner') returning id
  ),
  s as (
    insert into services (slug, name, duration_minutes, price_paise, sort_order) values
      ('ayurveda', 'Ayurveda', 45, 80000, 1),
      ('panchakarma', 'Panchakarma', 60, 150000, 2)
    returning id
  ),
  links as (
    insert into practitioner_services (practitioner_id, service_id)
    select p.id, s.id from p, s
  )
  insert into availability_rules (practitioner_id, weekday, start_time, end_time)
  select p.id, d, '09:00', '18:00' from p, generate_series(0, 6) d;

  create table contact_messages (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(name) <= 80),
    email text not null check (char_length(email) <= 254),
    phone text check (char_length(phone) <= 20),
    subject text check (char_length(subject) <= 120),
    message text not null check (char_length(message) <= 1000),
    handled boolean not null default false,
    created_at timestamptz not null default now()
  );

  -- Mirrors docs/sql/rate-limits.sql (the website's rate limiter).
  create table rate_limits (
    key text not null check (char_length(key) <= 200),
    window_start timestamptz not null,
    count integer not null default 1 check (count >= 1),
    primary key (key, window_start)
  );

  create table booking_requests (
    id uuid primary key default gen_random_uuid(),
    reference text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
    user_id uuid not null references profiles(id) on delete cascade,
    service_slug text not null,
    preferred_date date not null,
    time_window text not null,
    consultation_type consultation_type not null,
    contact_name text not null,
    contact_phone text not null,
    contact_email text not null,
    notes text,
    status text not null default 'new',
    clinic_notes text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );
`);
await sql.end();

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    await cluster.stop();
    process.exit(0);
  });
}
console.log(`test db on ${PORT}`);
