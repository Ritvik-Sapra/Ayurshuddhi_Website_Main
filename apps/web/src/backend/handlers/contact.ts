import "server-only";
import { after } from "next/server";
import { db } from "@/backend/db/client";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { contactMessages } from "@ayurshuddhi/db/schema";
import { contactSchema } from "@ayurshuddhi/shared/schemas/contact";
import { sendContactNotification } from "@/backend/services/notifications";
import { clientIpFrom } from "@/backend/requestContext";
import { checkRateLimit } from "@/backend/services/rateLimit";
import { verifyTurnstile } from "@/backend/services/spam";
import { getCurrentMember } from "@/backend/services/profile";
import { json, memberAccessDenied } from "@/backend/handlers/http";
import { BOT_CHECK_FAILED_MESSAGE } from "@ayurshuddhi/shared/constants";
import { botCheckMissing } from "@ayurshuddhi/shared/schemas/turnstile";

/** POST /api/contact: validates a contact message and stores it in `contact_messages`. */
export async function handleContact(request: Request): Promise<Response> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ ok: false, message: "Invalid request." }, 400);
  }

  const parsed = contactSchema.safeParse(payload);
  if (!parsed.success) {
    // The bot check comes first: no token (or a malformed one) is a failed check, whatever else is wrong.
    if (botCheckMissing(parsed.error)) {
      return json({ ok: false, code: "turnstile_failed", message: BOT_CHECK_FAILED_MESSAGE }, 400);
    }
    return json(
      {
        ok: false,
        message: "Please check the highlighted fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      400,
    );
  }
  const { website, ...message } = parsed.data;
  void website;

  // First, before any rate-limit, database or email work.
  const ip = clientIpFrom(request.headers);
  if (!(await verifyTurnstile(message.turnstileToken, ip))) {
    return json({ ok: false, code: "turnstile_failed", message: BOT_CHECK_FAILED_MESSAGE }, 400);
  }
  // Per IP and per email (default limit: 5 every 10 minutes). Fail closed: no counter, no message stored.
  const limited = await checkRateLimit("contact", [
    `ip:${ip}`,
    `email:${message.email.trim().toLowerCase()}`,
  ]);
  if (limited === "limited") {
    return json(
      { ok: false, message: "Too many requests. Please try again in a few minutes." },
      429,
    );
  }
  if (limited === "unavailable") {
    return json({ ok: false, message: "Something went wrong on our side. Please try again." }, 503);
  }

  const member = await getCurrentMember();
  if (!member) {
    return json({ ok: false, message: "Please log in to send your details." }, 401);
  }
  const denied = memberAccessDenied(member);
  if (denied) return denied;
  try {
    await db.insert(contactMessages).values({
      name: message.fullName,
      email: message.email,
      phone: message.phone || null,
      subject: message.subject,
      message: message.message,
    });
  } catch (error) {
    // Code only: drizzle's error message includes the query parameters (name, email, phone).
    console.error("[api/contact] insert failed:", dbErrorCode(error) ?? "unknown");
    return json({ ok: false, message: "Something went wrong on our side. Please try again." }, 500);
  }

  // The message is already saved: the notification runs after the response and cannot fail it.
  after(() => sendContactNotification({ userId: member.id, ...message }));

  return json({ ok: true });
}
