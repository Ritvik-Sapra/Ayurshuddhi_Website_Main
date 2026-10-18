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
