import "server-only";
import { notInArray, sql, type SQL, type SQLWrapper } from "drizzle-orm";
import { bookings, profiles } from "@ayurshuddhi/db/schema";
import { CLINIC_TIME_ZONE } from "@ayurshuddhi/shared/constants";

export { isoUtc } from "@ayurshuddhi/db/sql";

/** The clinic's time zone as a SQL literal (a constant from our code, never user input). */
export const zoneSql = sql.raw(`'${CLINIC_TIME_ZONE}'`);

/** Midnight at the start of today in clinic time (Asia/Kolkata), as a timestamptz. */
export const todayStart = sql`(date_trunc('day', now() at time zone ${zoneSql}) at time zone ${zoneSql})`;

/** `todayStart` moved by whole calendar days (negative = earlier). */
export const daysFromToday = (days: number): SQL =>
  sql`(${todayStart} + make_interval(days => ${sql.raw(String(Math.trunc(days)))}))`;

/** Rows per page on every list. */
export const PAGE_SIZE = 25;

/** Escapes LIKE wildcards so a search for "50%" matches the text, not everything. */
export const likePattern = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

const clean = (value: SQLWrapper) => sql`nullif(btrim(${value}), '')`;

/**
 * The patient's contact details as booked (the snapshot columns), falling back to the linked
 * profile only when the snapshot is empty. Queries that use these must left-join `profiles`.
 */
export const patientName = sql<
  string | null
>`coalesce(${clean(bookings.patientName)}, ${clean(profiles.fullName)})`;
export const patientPhone = sql<
  string | null
>`coalesce(${clean(bookings.patientPhone)}, ${clean(profiles.phone)})`;
export const patientEmail = sql<
  string | null
>`coalesce(${clean(bookings.patientEmail)}, ${clean(profiles.email)})`;

/**
 * A booking that counts as a visit in the Overview: not cancelled, and not an online booking still
 * waiting for its payment (that is not a confirmed visit yet).
 */
export const countsAsVisit = notInArray(bookings.status, ["cancelled", "pending_payment"]);
