import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { notificationLog } from "@ayurshuddhi/db/schema";

// Every function here takes a user id that MUST come from a verified `auth.getUser()` /
// `verifyOtp()` result, never from a request. `db` bypasses RLS, so the id is the only scope.

/**
 * Appends a row to `notification_log` for an email we sent (or failed to send). `error` is a short
 * provider code, never a message, so no address or other personal data lands in the table.
 */
export async function recordNotification(
  entry: {
    userId: string;
    bookingId?: string;
    template: string;
    status: "sent" | "failed";
    providerId?: string;
    error?: string;
  },
  executor: Pick<typeof db, "insert"> = db,
): Promise<void> {
  await executor.insert(notificationLog).values({
    userId: entry.userId,
    bookingId: entry.bookingId,
    channel: "email",
    template: entry.template,
    status: entry.status,
    providerId: entry.providerId,
    error: entry.error,
  });
}

/** True when an email of this template was already sent to the user (failed attempts don't count). */
export async function hasSentNotification(
  userId: string,
  template: string,
  executor: Pick<typeof db, "select"> = db,
): Promise<boolean> {
  const rows = await executor
    .select({ id: notificationLog.id })
    .from(notificationLog)
    .where(
      and(
        eq(notificationLog.userId, userId),
        eq(notificationLog.channel, "email"),
        eq(notificationLog.template, template),
        eq(notificationLog.status, "sent"),
      ),
    )
    .limit(1);
  return rows.length > 0;
}
