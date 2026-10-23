import "server-only";
import { and, count, gte, ne, sql } from "drizzle-orm";
import { bookings, profiles } from "@ayurshuddhi/db/schema";
import { db } from "@/backend/db/client";
import { safely } from "@/backend/metrics/result";
import { daysFromToday } from "@/backend/queries/sql";

/** Read-only metrics from our own database. Each one fails alone (see `safely`). */

/** Bookings made in the last `days` clinic days, unpaid online ones left out: the "booked a visit" side of the funnel. */
export const getBookingsMade = (days: number) =>
  safely(async () => {
    const [row] = await db
      .select({ total: count() })
      .from(bookings)
      .where(
        and(
          ne(bookings.status, "pending_payment"),
          gte(bookings.createdAt, daysFromToday(1 - days)),
        ),
      );
    return row?.total ?? 0;
  });

/** People with an account (`profiles`, created when the email is confirmed), admins left out: all, and new in the last `days` days. */
export const getAccounts = (days: number) =>
  safely(async () => {
    const [row] = await db
      .select({
        total: count(),
        recent:
          sql<number>`count(*) filter (where ${profiles.createdAt} >= ${daysFromToday(1 - days)})`.mapWith(
            Number,
          ),
      })
      .from(profiles)
      .where(ne(profiles.role, "admin"));
    return { total: row?.total ?? 0, recent: row?.recent ?? 0 };
  });

/** Size of the whole database, in megabytes. */
export const getDatabaseSizeMb = () =>
  safely(async () => {
    const rows = await db.execute<{ bytes: string }>(
      sql`select pg_database_size(current_database())::bigint as bytes`,
    );
    return Number(Array.from(rows)[0]?.bytes ?? 0) / (1024 * 1024);
  });
