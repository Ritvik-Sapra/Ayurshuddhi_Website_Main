import "server-only";
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { dbErrorCode } from "@/backend/db/errors";
import { bookingRequests, profiles } from "@/backend/db/schema";
import { json } from "@/backend/handlers/http";
import { isRateLimited } from "@/backend/services/spam";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { bookingRequestSchema } from "@/shared/schemas/bookingRequest";

/** Per signed-in member: 3 requests an hour. */
const BOOKING_LIMIT = { max: 3, windowMs: 60 * 60 * 1000 };
/** Open requests (not yet confirmed or closed by the clinic) a member may have at once. */
const MAX_OPEN_REQUESTS = 5;
const OPEN_STATUSES = ["new", "contacted"] as const;

/**
 * POST /api/book: stores a consultation REQUEST for the signed-in member. The clinic confirms it
 * by phone or email. The user id and email come only from the verified session, never the body.
 */
export async function handleBooking(request: Request): Promise<Response> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return json(
      { ok: false, code: "unauthorized", message: "Please log in to request a consultation." },
      401,
    );
  }
  if (!user.email) {
    return json(
      { ok: false, message: "Your account has no email address. Please contact us." },
      400,
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ ok: false, message: "Invalid request." }, 400);
  }

  const parsed = bookingRequestSchema.safeParse(payload);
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
  const { website, ...booking } = parsed.data;
  // Honeypot filled: look successful to the bot, store nothing.
  if (website) return json({ ok: true });

  if (isRateLimited(`book:${user.id}`, BOOKING_LIMIT)) {
    return json(
      {
        ok: false,
        code: "rate_limited",
        message: "Too many requests. Please try again in an hour.",
      },
      429,
    );
  }

  try {
    // Members agree to the terms when signing up (Google sign-ups on the complete-profile step).
    const [profile] = await db
      .select({ termsAcceptedAt: profiles.termsAcceptedAt })
      .from(profiles)
      .where(eq(profiles.id, user.id))
      .limit(1);
    if (!profile?.termsAcceptedAt) {
      return json(
        {
          ok: false,
          code: "profile_incomplete",
          message:
            "Please agree to our Terms of Service and Privacy Policy to request a consultation.",
        },
        403,
      );
    }

    const [open] = await db
      .select({ n: count() })
      .from(bookingRequests)
      .where(
        and(
          eq(bookingRequests.userId, user.id),
          inArray(bookingRequests.status, [...OPEN_STATUSES]),
        ),
      );
    if ((open?.n ?? 0) >= MAX_OPEN_REQUESTS) {
      return json(
        {
          ok: false,
          code: "too_many_open",
          message: `You already have ${MAX_OPEN_REQUESTS} requests waiting for the clinic. We will contact you about those first.`,
        },
        429,
      );
    }

    // booking_requests.user_id references profiles. Fill name and phone only where they are
    // still empty (the insert is a guard in case the row disappears in between).
    await db
      .insert(profiles)
      .values({
        id: user.id,
        email: user.email,
        fullName: booking.contactName,
        phone: booking.contactPhone,
      })
      .onConflictDoUpdate({
        target: profiles.id,
        set: {
          fullName: sql`coalesce(nullif(trim(${profiles.fullName}), ''), excluded.full_name)`,
          phone: sql`coalesce(nullif(trim(${profiles.phone}), ''), excluded.phone)`,
        },
      });

    const [created] = await db
      .insert(bookingRequests)
      .values({
        userId: user.id,
        serviceSlug: booking.service,
        preferredDate: booking.preferredDate,
        timeWindow: booking.timeWindow,
        consultationType: booking.consultationType,
        contactName: booking.contactName,
        contactPhone: booking.contactPhone,
        contactEmail: user.email,
        notes: booking.notes ?? null,
      })
      .returning({ reference: bookingRequests.reference });

    return json({ ok: true, reference: created.reference });
  } catch (error) {
    if (dbErrorCode(error) === "23505") {
      return json(
        {
          ok: false,
          code: "duplicate_request",
          message:
            "You already have an open request for this service on this date. We will contact you about it.",
        },
        409,
      );
    }
    // Code only: never the message, which can echo submitted names, phones or emails.
    console.error("[api/book] insert failed:", dbErrorCode(error) ?? "unknown");
    return json({ ok: false, message: "Something went wrong on our side. Please try again." }, 500);
  }
}
