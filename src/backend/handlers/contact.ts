import "server-only";
import { db } from "@/backend/db/client";
import { contactMessages } from "@/backend/db/schema";
import { contactSchema } from "@/shared/schemas/contact";
import { sendEmail } from "@/backend/services/email";
import { clientIp, isRateLimited, verifyTurnstile } from "@/backend/services/spam";
import { getCurrentMember } from "@/backend/services/profile";
import { json } from "@/backend/handlers/http";

/** POST /api/contact: validates a contact message and stores it in `contact_messages`. */
export async function handleContact(request: Request): Promise<Response> {
  if (isRateLimited(clientIp(request))) {
    return json(
      { ok: false, message: "Too many requests. Please try again in a few minutes." },
      429,
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ ok: false, message: "Invalid request." }, 400);
  }

  const parsed = contactSchema.safeParse(payload);
  if (!parsed.success) {
    return json(
      {
        ok: false,
        message: "Please check the highlighted fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      400,
    );
  }
  const member = await getCurrentMember();
  if (!member) {
    return json({ ok: false, message: "Please log in to send your details." }, 401);
  }
  if (!member.isComplete) {
    return json(
      {
        ok: false,
        code: "profile_incomplete",
        message: "Please finish your profile to send your details.",
      },
      403,
    );
  }
  if (!(await verifyTurnstile())) {
    return json({ ok: false, message: "Spam check failed. Please try again." }, 400);
  }

  const { website, ...message } = parsed.data;
  void website;

  try {
    await db.insert(contactMessages).values({
      name: message.fullName,
      email: message.email,
      phone: message.phone || null,
      subject: message.subject,
      message: message.message,
    });
  } catch (error) {
    // Message only: the error text never includes the visitor's details.
    console.error("[api/contact] insert failed:", error instanceof Error ? error.message : error);
    return json({ ok: false, message: "Something went wrong on our side. Please try again." }, 500);
  }

  // The message is already saved; a failed notification must not tell the visitor it wasn't.
  try {
    await sendEmail({
      subject: `Website message: ${message.subject}`,
      replyTo: message.email,
      text: [
        `Name: ${message.fullName}`,
        `Email: ${message.email}`,
        `Phone: ${message.phone || "-"}`,
        `Subject: ${message.subject}`,
        "",
        message.message,
      ].join("\n"),
    });
  } catch (error) {
    console.error("[api/contact] email failed:", error instanceof Error ? error.message : error);
  }

  return json({ ok: true });
}
