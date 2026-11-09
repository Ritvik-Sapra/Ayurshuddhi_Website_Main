import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { sendWelcomeEmail } from "@/backend/services/email";
import { hasSentNotification, recordNotification } from "@/backend/services/notificationLog";

const TEMPLATE = "welcome_email";

/** The same verified member may finish email confirmation and OAuth concurrently. */
export async function sendWelcomeEmailOnce({
  userId,
  email,
  siteUrl,
}: {
  userId: string;
  email?: string | null;
  siteUrl: string;
}): Promise<void> {
  if (!email) return;
  const key = `${TEMPLATE}:${userId}`;
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
      if (await hasSentNotification(userId, TEMPLATE, tx)) return;
      const result = await sendWelcomeEmail({ to: email, siteUrl, idempotencyKey: key });
      if (!result.ok) console.error("[welcome-email] not sent:", result.error);
      await recordNotification(
        {
          userId,
          template: TEMPLATE,
          status: result.ok ? "sent" : "failed",
          providerId: result.ok ? result.id : undefined,
          error: result.ok ? undefined : result.error,
        },
        tx,
      );
    });
  } catch (error) {
    console.error("[welcome-email] failed:", dbErrorCode(error) ?? "unknown");
  }
}
