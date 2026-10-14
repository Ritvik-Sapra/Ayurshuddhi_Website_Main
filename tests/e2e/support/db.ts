import postgres from "postgres";
import { PRIVACY_VERSION, TERMS_VERSION } from "../../../src/shared/constants";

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
