import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { PRIVACY_VERSION, TERMS_VERSION } from "@ayurshuddhi/shared/constants";

/** The local test database (tests/e2e/support/test-db.mjs), never the real one. */
const sql = postgres("postgres://postgres:postgres@127.0.0.1:54330/postgres", {
  max: 2,
  onnotice: () => {},
});

type Consent = "current" | "withdrawn" | "outdated" | "none";

/**
 * Puts a member in the test database: a profile (complete unless `fullName` or `phone` is null)
 * and a consent history ending in `consent`.
 */
export async function seedMember(
  user: { id: string; email: string },
  {
    fullName = "Test Member",
    phone = "+91 98765 43210",
    consent = "current",
  }: { fullName?: string | null; phone?: string | null; consent?: Consent } = {},
) {
  await sql`
    insert into profiles (id, email, full_name, phone)
    values (${user.id}, ${user.email}, ${fullName}, ${phone})
    on conflict (id) do update set full_name = excluded.full_name, phone = excluded.phone`;
  const add = (action: "granted" | "withdrawn", version: string) =>
    sql`insert into consent_logs (user_id, action, terms_version, privacy_version, source)
        values (${user.id}, ${action}, ${version}, ${version}, 'signup')`;
  if (consent === "current") await add("granted", TERMS_VERSION);
  if (consent === "withdrawn") {
    await add("granted", TERMS_VERSION);
    await add("withdrawn", TERMS_VERSION);
  }
  if (consent === "outdated") await add("granted", "2000-01-01");
}

export async function consentRows(userId: string) {
  return sql<{ action: string; source: string; terms_version: string; privacy_version: string }[]>`
    select action, source, terms_version, privacy_version
    from consent_logs where user_id = ${userId} order by id`;
}

export async function profileRow(userId: string) {
  const [row] = await sql<
    { full_name: string | null; phone: string | null; terms_accepted_at: Date | null }[]
  >`select full_name, phone, terms_accepted_at from profiles where id = ${userId}`;
  return row;
}

export { PRIVACY_VERSION, TERMS_VERSION };

export async function notificationRows(userId: string) {
  return sql<
    {
      channel: string;
      template: string;
      status: string;
      provider_id: string | null;
      error: string | null;
    }[]
  >`
    select channel, template, status, provider_id, error
    from notification_log where user_id = ${userId} order by created_at`;
}

/** Puts an earlier email in the log, as if it had been sent (or had failed) before. */
export async function seedNotification(
  userId: string,
  status: "sent" | "failed",
  template = "welcome_email",
) {
  await sql`
    insert into notification_log (user_id, channel, template, status)
    values (${userId}, 'email', ${template}, ${status})`;
}

/** A practitioner and service of one test's own, open 09:00 to 18:00 IST every day. */
export async function seedBookableService({
  pricePaise = 80000,
  durationMinutes = 45,
}: { pricePaise?: number; durationMinutes?: number } = {}) {
  const slug = `test-${randomUUID().slice(0, 8)}`;
  const name = `Service ${slug}`;
  const [row] = await sql<{ practitioner_id: string; service_id: string }[]>`
    with p as (
      insert into practitioners (name) values (${`Practitioner ${slug}`}) returning id
    ),
    s as (
      insert into services (slug, name, duration_minutes, price_paise)
      values (${slug}, ${name}, ${durationMinutes}, ${pricePaise}) returning id
    ),
    links as (
      insert into practitioner_services (practitioner_id, service_id) select p.id, s.id from p, s
    ),
    rules as (
      insert into availability_rules (practitioner_id, weekday, start_time, end_time)
      select p.id, d, '09:00', '18:00' from p, generate_series(0, 6) d
    )
    select p.id as practitioner_id, s.id as service_id from p, s`;
  return {
    slug,
    name,
    serviceId: row.service_id,
    practitionerId: row.practitioner_id,
    pricePaise,
    durationMinutes,
  };
}

export type BookingRow = {
  id: string;
  reference: string;
  patient_id: string | null;
  patient_name: string | null;
  patient_phone: string | null;
  patient_email: string | null;
  status: string;
  payment_mode: string;
  price_paise: number;
  hold_expires_at: Date | null;
  consent_at: Date | null;
  starts_at: Date;
  ends_at: Date;
  notes: string | null;
  cancelled_at: Date | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
};

export async function bookingRows(serviceId: string) {
  return sql<BookingRow[]>`
    select id, reference, patient_id, patient_name, patient_phone, patient_email, status,
      payment_mode, price_paise, hold_expires_at, consent_at, starts_at, ends_at, notes,
      cancelled_at, cancelled_by, cancel_reason
    from bookings where service_id = ${serviceId} order by created_at`;
}

/** Puts a booking straight into the test database (for the profile and admin pages). */
export async function seedBookingRow(
  service: { serviceId: string; practitionerId: string; durationMinutes: number },
  {
    startsAt,
    patientId = null,
    status = "confirmed",
    name = "Test Member",
    phone = "+919876543210",
    email = null,
    notes = null,
  }: {
    startsAt: Date;
    patientId?: string | null;
    status?: "confirmed" | "cancelled" | "completed" | "no_show";
    name?: string;
    phone?: string;
    email?: string | null;
    notes?: string | null;
  },
) {
  const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60_000);
  const [row] = await sql<{ id: string; reference: string }[]>`
    insert into bookings
      (patient_id, practitioner_id, service_id, starts_at, ends_at, consultation_type, status,
       price_paise, hold_expires_at, notes, patient_name, patient_phone, patient_email,
       payment_mode, consent_at)
    values
      (${patientId}, ${service.practitionerId}, ${service.serviceId}, ${startsAt}, ${endsAt},
       'in_person', ${status}, 80000, null, ${notes}, ${name}, ${phone}, ${email},
       'pay_at_clinic', now())
    returning id, reference`;
  return row;
}

export async function setRole(userId: string, role: "patient" | "admin") {
  await sql`update profiles set role = ${role} where id = ${userId}`;
}

export async function auditRows(entityId: string) {
  return sql<{ actor_id: string | null; action: string; entity: string; metadata: unknown }[]>`
    select actor_id, action, entity, metadata from audit_logs
    where entity_id = ${entityId} order by id`;
}

/** Closes a whole clinic day (IST) for a practitioner, as the clinic would for a holiday. */
export async function blockDay(practitionerId: string, date: string) {
  await sql`
    insert into availability_exceptions (practitioner_id, starts_at, ends_at, reason)
    values (${practitionerId}, (${date}::date)::timestamp at time zone 'Asia/Kolkata',
            (${date}::date + 1)::timestamp at time zone 'Asia/Kolkata', 'test')`;
}

/** A contact message as the website would have stored it. */
export async function seedContactMessage(message = "A question about Panchakarma timings.") {
  const [row] = await sql<{ id: string }[]>`
    insert into contact_messages (name, email, subject, message)
    values ('Contact Person', 'contact-person@example.com', 'General Inquiry', ${message})
    returning id`;
  return row;
}

export async function contactMessageRow(id: string) {
  const [row] = await sql<
    { handled: boolean }[]
  >`select handled from contact_messages where id = ${id}`;
  return row;
}

/** Changes a booking's status behind an open page's back, as another admin would. */
export async function setBookingStatus(id: string, status: "completed" | "no_show" | "cancelled") {
  await sql`update bookings set status = ${status} where id = ${id}`;
}

export async function bookingById(id: string) {
  const [row] = await sql<
    { status: string; cancelled_by: string | null; cancel_reason: string | null }[]
  >`select status, cancelled_by, cancel_reason from bookings where id = ${id}`;
  return row;
}

/**
 * A schema that holds only a profiles table: a connection with `search_path=faultschema` (the admin
 * server on :3207) finds its admin there but has no bookings or messages tables, so every page query
 * fails fast. For tests of what the admin app does when a query fails.
 */
export async function seedFaultAdmin(user: { id: string; email: string }) {
  await sql`create schema if not exists faultschema`;
  await sql`
    create table if not exists faultschema.profiles (
      id uuid primary key, email text, full_name text, role text, deleted_at timestamptz)`;
  await sql`
    insert into faultschema.profiles (id, email, full_name, role)
    values (${user.id}, ${user.email}, 'Fault Admin', 'admin')
    on conflict (id) do update set role = 'admin', deleted_at = null`;
}
