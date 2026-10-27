// Seeds the throwaway test database that `npm run test:audit` starts, and writes the seed file
// (paths.ts) the audit specs read. Every email starts "login-ok-" so the Supabase mock accepts
// "a-strong-password" for it, and every id is idForEmail(email), as the mock derives it.
import { mkdirSync, writeFileSync } from "node:fs";
import postgres from "postgres";
import { PRIVACY_VERSION, TERMS_VERSION } from "@ayurshuddhi/shared/constants";
import { idForEmail } from "../e2e/support/ids.mjs";
import { OUT, SEED_FILE, type SeedTester, type SeedUser } from "./paths";

/** Tester name -> phone prefix: the "int" specs and the "pen" (render) spec each get their own users. */
const TESTERS = { pen: "91", int: "92" } as const;

type Role = keyof SeedTester["users"];
const ROLES: Record<Role, number> = {
  unconfirmed: 1,
  incomplete: 2,
  noconsent: 3,
  memberA: 4,
  memberB: 5,
  admin: 6,
  spare1: 7,
  spare2: 8,
};

export async function seedAudit(databaseUrl: string): Promise<void> {
  const sql = postgres(databaseUrl, { max: 1, onnotice: () => {} });
  const testers: Record<string, SeedTester> = {};

  for (const [tester, prefix] of Object.entries(TESTERS)) {
    const users = Object.fromEntries(
      (Object.entries(ROLES) as [Role, number][]).map(([role, n]) => {
        const email = `login-ok-${tester}-${role.toLowerCase()}@audit.test`;
        const user: SeedUser = {
          role: role.toLowerCase(),
          email,
          id: idForEmail(email),
          phone: `+91${prefix}${String(n).padStart(8, "0")}`,
        };
        return [role, user];
      }),
    ) as SeedTester["users"];

    const addProfile = (
      u: SeedUser,
      {
        name = `Audit ${tester} ${u.role}`,
        phone = u.phone as string | null,
        role = "patient",
      } = {},
    ) =>
      sql`insert into profiles (id, email, full_name, phone, role) values (${u.id}, ${u.email}, ${name}, ${phone}, ${role})
        on conflict (id) do update set full_name = excluded.full_name, phone = excluded.phone, role = excluded.role`;
    const consent = (u: SeedUser, action: "granted" | "withdrawn") =>
      sql`insert into consent_logs (user_id, action, terms_version, privacy_version, source) values (${u.id}, ${action}, ${TERMS_VERSION}, ${PRIVACY_VERSION}, 'signup')`;

    // unconfirmed: no profile row (the live trigger creates one only on confirmation)
    await addProfile(users.incomplete, { phone: null });
    await consent(users.incomplete, "granted");
    await addProfile(users.noconsent);
    await consent(users.noconsent, "granted");
    await consent(users.noconsent, "withdrawn");
    for (const key of ["memberA", "memberB", "spare1", "spare2"] as const) {
      await addProfile(users[key]);
      await consent(users[key], "granted");
    }
    await addProfile(users.admin, { role: "admin" });
    await consent(users.admin, "granted");

    // Own practitioner + service, open 09:00-18:00 IST every day.
    const slug = `audit-${tester}`;
    const [svc] = await sql<{ practitioner_id: string; service_id: string }[]>`
      with p as (insert into practitioners (name) values (${`Audit Practitioner ${tester}`}) returning id),
      s as (insert into services (slug, name, duration_minutes, price_paise) values (${slug}, ${`Audit Service ${tester}`}, 30, 50000) returning id),
      l as (insert into practitioner_services (practitioner_id, service_id) select p.id, s.id from p, s),
      r as (insert into availability_rules (practitioner_id, weekday, start_time, end_time) select p.id, d, '09:00', '18:00' from p, generate_series(0, 6) d)
      select p.id as practitioner_id, s.id as service_id from p, s`;

    // Bookings: member B has one upcoming (for IDOR probes); one legacy guest booking (patient_id
    // null); one booking with hostile strings in the snapshot/notes for admin rendering checks.
    const day = (n: number, hh: string) => {
      const d = new Date(Date.now() + n * 86400000);
      return new Date(`${d.toISOString().slice(0, 10)}T${hh}:00:00+05:30`);
    };
    const insert = (
      startsAt: Date,
      patientId: string | null,
      name: string,
      phone: string,
      email: string,
      notes: string,
    ) => sql<{ id: string; reference: string }[]>`
      insert into bookings (patient_id, practitioner_id, service_id, starts_at, ends_at, consultation_type, status, price_paise, hold_expires_at,
        notes, patient_name, patient_phone, patient_email, payment_mode, consent_at)
      values (${patientId}, ${svc.practitioner_id}, ${svc.service_id}, ${startsAt}, ${new Date(startsAt.getTime() + 1800000)}, 'in_person', 'confirmed', 50000, null,
        ${notes}, ${name}, ${phone}, ${email}, 'pay_at_clinic', now()) returning id, reference`;
    const [bookingB] = await insert(
      day(20, "10"),
      users.memberB.id,
      `Audit ${tester} memberb`,
      users.memberB.phone,
      users.memberB.email,
      "member B private note",
    );
    const [guest] = await insert(
      day(21, "10"),
      null,
      "Legacy Guest",
      `+91${prefix}99999999`,
      "legacy-guest@audit.test",
      "legacy guest note",
    );
    const [hostile] = await insert(
      day(22, "10"),
      users.spare2.id,
      `<img src=x onerror=alert(1)>"'`,
      "javascript:a()",
      `"><svg onload=alert(1)>@x.test`,
      `</script><script>alert(1)</script> javascript:alert(1) {{7*7}} ‮evil`,
    );
    const [message] = await sql<
      { id: string }[]
    >`insert into contact_messages (name, email, phone, subject, message)
      values (${`<img src=x onerror=alert('${tester}')>`}, ${`javascript:alert(1)//@x.test`}, ${"javascript:alert(1)"}, ${`<script>alert(1)</script>`}, ${`[link](javascript:alert(1)) <b>bold</b>​`})
      returning id`;
    const [request] = await sql<
      { id: string; reference: string }[]
    >`insert into booking_requests (user_id, service_slug, preferred_date, time_window, consultation_type, contact_name, contact_phone, contact_email, notes, clinic_notes)
      values (${users.memberA.id}, ${slug}, current_date + 5, 'morning', 'in_person', 'Audit A', ${users.memberA.phone}, ${users.memberA.email}, 'patient note', 'CLINIC-ONLY NOTE: must never reach the member')
      returning id, reference`;

    testers[tester] = {
      users,
      service: {
        slug,
        serviceId: svc.service_id,
        practitionerId: svc.practitioner_id,
        durationMinutes: 30,
      },
      bookings: { memberB: bookingB, legacyGuest: guest, hostileStrings: hostile },
      contactMessageId: message.id,
      legacyBookingRequest: request,
    };
  }

  await sql.end();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(SEED_FILE, JSON.stringify({ testers }, null, 2));
}
