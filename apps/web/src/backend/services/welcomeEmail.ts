import "server-only";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { sendWelcomeEmail } from "@/backend/services/email";
import { hasSentNotification, recordNotification } from "@/backend/services/notificationLog";

const TEMPLATE = "welcome_email";

/**
 * Sends the welcome email unless this user was already sent one (a `sent` row in
 * `notification_log`), then records the outcome. Safe to call on every sign-in path: email
 * confirmation and Google sign-in both use it, so a member who signs up one way and later signs in
 * the other way is never emailed twice. A `failed` row does not block, so a later sign-in retries.
 *
 * `userId` MUST come from a verified `auth.getUser()` / `verifyOtp()` result, never from a request.
 * Never throws and logs only codes (no address, no token): a failed email must never block login.
 * If the log cannot be read, nothing is sent, because a duplicate is worse than a missing welcome.
 */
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

  try {
    if (await hasSentNotification(userId, TEMPLATE)) return;
  } catch (error) {
    console.error(
      "[welcome-email] could not read notification_log:",
      dbErrorCode(error) ?? "unknown",
    );
    return;
  }

  const result = await sendWelcomeEmail({ to: email, siteUrl });
  if (!result.ok) console.error("[welcome-email] not sent:", result.error);

  // One retry: a lost "sent" row is the one way a second email could go out later.
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      await recordNotification({
        userId,
        template: TEMPLATE,
        status: result.ok ? "sent" : "failed",
        providerId: result.ok ? result.id : undefined,
        error: result.ok ? undefined : result.error,
      });
      return;
    } catch (error) {
      console.error(
        "[welcome-email] could not write notification_log:",
        dbErrorCode(error) ?? "unknown",
      );
    }
  }
}
