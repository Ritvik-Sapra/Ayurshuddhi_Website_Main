"use server";
import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/backend/db/client";
import { requireAdminForAction } from "@/backend/auth/requireAdmin";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { auditLogs, bookings, contactMessages } from "@ayurshuddhi/db/schema";
import {
  adminBookingStatusInput,
  adminMessageHandledInput,
  type AdminActionResult,
} from "@ayurshuddhi/shared/schemas/adminBooking";

const DEFAULT_CANCEL_REASON = "Cancelled by the clinic";

const NO_ACCESS: AdminActionResult = { ok: false, message: "You don't have access to this." };
const NEEDS_CODE: AdminActionResult = {
  ok: false,
  code: "mfa_required",
  message: "Enter your authenticator code to continue.",
};
const FAILED: AdminActionResult = { ok: false, message: "Something went wrong. Please try again." };

/** What an action answers when the guard said no. */
function guardAnswer(error: "signed_out" | "forbidden" | "mfa_required" | "unavailable") {
  if (error === "mfa_required") return NEEDS_CODE;
  return error === "unavailable" ? FAILED : NO_ACCESS;
}

/**
 * Admin: closes a confirmed booking as completed, no-show or cancelled. The guard (admin and an
 * authenticator code this session) is the first statement; the actor is the verified user, never
 * a field of the form. Only a booking that is still 'confirmed' changes: the WHERE carries the
 * expected status, so if two admins click at once, one update applies and the other matches
 * nothing and gets a conflict. The audit_logs row is written in the same transaction.
 */
export async function updateBookingStatusAction(
  _previous: AdminActionResult | null,
  formData: FormData,
): Promise<AdminActionResult> {
  const guard = await requireAdminForAction();
  if (!guard.ok) return guardAnswer(guard.error);
  const { admin } = guard;

  const parsed = adminBookingStatusInput.safeParse({
    bookingId: formData.get("bookingId"),
    status: formData.get("status"),
    reason: formData.get("reason") ?? undefined,
  });
  if (!parsed.success) return { ok: false, message: "That change isn't valid." };
  const { bookingId, status, reason } = parsed.data;

  try {
    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(bookings)
        .set(
          status === "cancelled"
            ? {
                status,
                cancelledAt: sql`now()`,
                cancelledBy: admin.id,
                cancelReason: reason || DEFAULT_CANCEL_REASON,
              }
            : { status },
        )
        .where(and(eq(bookings.id, bookingId), eq(bookings.status, "confirmed")))
        .returning({ id: bookings.id });
      if (!row) return false;
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: `booking.${status}`,
        entity: "bookings",
        entityId: row.id,
        metadata: { from: "confirmed", to: status },
      });
      return true;
    });
    if (!updated) {
      return {
        ok: false,
        code: "conflict",
        message: "This booking was already updated. Refresh to see its current status.",
      };
    }
  } catch (error) {
    console.error("[admin] status update failed:", dbErrorCode(error) ?? "unknown");
    return FAILED;
  }

  revalidatePath("/bookings");
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath("/");
  return { ok: true, message: "Saved." };
}

/**
 * Admin: marks one contact message as handled. Same guard and same concurrency rule as above: the
 * WHERE carries `handled = false`, so a message someone else already handled is a conflict, and the
 * audit_logs row is written in the same transaction.
 */
export async function markMessageHandledAction(
  _previous: AdminActionResult | null,
  formData: FormData,
): Promise<AdminActionResult> {
  const guard = await requireAdminForAction();
  if (!guard.ok) return guardAnswer(guard.error);
  const { admin } = guard;

  const parsed = adminMessageHandledInput.safeParse({ messageId: formData.get("messageId") });
  if (!parsed.success) return { ok: false, message: "That change isn't valid." };
  const { messageId } = parsed.data;

  try {
    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(contactMessages)
        .set({ handled: true })
        .where(and(eq(contactMessages.id, messageId), eq(contactMessages.handled, false)))
        .returning({ id: contactMessages.id });
      if (!row) return false;
      await tx.insert(auditLogs).values({
        actorId: admin.id,
        action: "message.handled",
        entity: "contact_messages",
        entityId: row.id,
        metadata: { from: "unhandled", to: "handled" },
      });
      return true;
    });
    if (!updated) {
      return {
        ok: false,
        code: "conflict",
        message: "This message was already marked as handled. Refresh to see it.",
      };
    }
  } catch (error) {
    console.error("[admin] mark handled failed:", dbErrorCode(error) ?? "unknown");
    return FAILED;
  }

  revalidatePath("/messages");
  revalidatePath(`/messages/${messageId}`);
  revalidatePath("/");
  return { ok: true, message: "Marked as handled." };
}
