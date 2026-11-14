import "server-only";
import { hasActiveConsent } from "@/backend/services/consent";
import { after } from "next/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { dbErrorCode, dbErrorConstraint } from "@ayurshuddhi/db/errors";
import { bookings, profiles, services } from "@ayurshuddhi/db/schema";
import { isoUtc } from "@ayurshuddhi/db/sql";
import { readJsonBody } from "@/backend/handlers/jsonBody";
import { json, memberAccessDenied } from "@/backend/handlers/http";
import { getBookableService, type BookableService } from "@/backend/services/bookableServices";
import { sendBookingNotifications, type ClinicContact } from "@/backend/services/notifications";
import {
  getVerifiedMemberUser,
  resolveMemberStatus,
  syncProfileFromAuth,
} from "@/backend/services/profile";
import { clientIpFrom } from "@/backend/requestContext";
import { verifyTurnstile } from "@/backend/services/spam";
import { BOT_CHECK_FAILED_MESSAGE } from "@ayurshuddhi/shared/constants";
import { botCheckMissing } from "@ayurshuddhi/shared/schemas/turnstile";
import { clinicDateOf } from "@ayurshuddhi/shared/dates";
import { normaliseIndianMobile } from "@ayurshuddhi/shared/schemas/phone";
import {
  SLOT_TAKEN,
  bookingRequestSchema,
  type BookingConfirmation,
  type BookingRequest,
} from "@ayurshuddhi/shared/schemas/bookingRequest";

/** A member may hold this many upcoming bookings at once... */
const MAX_UPCOMING = 2;
/** ...and make this many bookings in any 24 hours, cancelled ones included. */
const MAX_PER_DAY = 5;

const IDEMPOTENCY_CONSTRAINT = "bookings_idempotency_key_key";

const sameInstant = (a: string, b: string) => Date.parse(a) === Date.parse(b);

/** The profile's phone as bookings store it: +91XXXXXXXXXX when it is an Indian mobile, else spaces and dashes dropped. */
const bookingPhone = (phone: string) => normaliseIndianMobile(phone) ?? phone.replace(/[\s-]/g, "");

/** `db` or a transaction: anything that can run a select. */
type Executor = Pick<typeof db, "select">;

/** The booking already made with this idempotency key, if any, with what the confirmation shows. */
async function findByIdempotencyKey(key: string, executor: Executor = db) {
  const [row] = await executor
    .select({
      reference: bookings.reference,
      patientId: bookings.patientId,
      serviceName: services.name,
      serviceSlug: services.slug,
      notes: bookings.notes,
      startsAt: isoUtc(bookings.startsAt),
      endsAt: isoUtc(bookings.endsAt),
    })
    .from(bookings)
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .where(eq(bookings.idempotencyKey, key))
    .limit(1);
  return row;
}

/**
 * A retry of a submission that already went through (double click, network retry): the same
 * booking again, but only when the member and persisted booking inputs match. Anything else
 * reusing the key is refused, so a key can never be used to read someone else's booking.
 */
function replay(
  existing: NonNullable<Awaited<ReturnType<typeof findByIdempotencyKey>>>,
  request: BookingRequest,
  userId: string,
): Response {
  if (
    existing.patientId !== userId ||
    existing.serviceSlug !== request.serviceSlug ||
    existing.notes !== (request.notes ?? null) ||
    !sameInstant(existing.startsAt, request.startsAt)
  ) {
    return json(
      {
        ok: false,
        code: "DUPLICATE_SUBMISSION",
        message: "This form was already used for a different booking. Please check and try again.",
      },
      409,
    );
  }
  const { reference, serviceName, startsAt, endsAt } = existing;
  return json({ ok: true, booking: { reference, serviceName, startsAt, endsAt } });
}

/**
 * The slot is gone. If this very submission took it (its first attempt committed in the
 * meantime), answer with that booking; otherwise someone else did: 409 SLOT_TAKEN.
 */
async function slotTakenOrReplay(request: BookingRequest, userId: string): Promise<Response> {
  const existing = await findByIdempotencyKey(request.idempotencyKey);
  return existing ? replay(existing, request, userId) : json({ ok: false, ...SLOT_TAKEN }, 409);
}

/**
 * The slot starting at `startsAt`, if get_available_slots offers it for this service's
 * practitioner on `date`. Input validation only: two people can both pass this at once, and the
 * no_double_booking constraint decides between them at insert.
 */
async function findSlot(
  executor: Pick<typeof db, "execute">,
  service: BookableService,
  date: string,
  startsAt: string,
) {
  const rows = await executor.execute<{ starts_at: string; ends_at: string }>(sql`
    select
      to_char(starts_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as starts_at,
      to_char(ends_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as ends_at
    from get_available_slots(${service.practitionerId}::uuid, ${service.serviceId}::uuid, ${date}::date)
    where starts_at = ${startsAt}::timestamptz and starts_at > clock_timestamp()
    limit 1
  `);
  const [slot] = Array.from(rows);
  return slot ? { startsAt: slot.starts_at, endsAt: slot.ends_at } : undefined;
}

/**
 * POST /api/book: books a consultation for a signed-in member (401 otherwise), paid in cash at the
 * clinic. Everything that matters is decided here, never taken from the client: the service,
 * price, duration, practitioner and end time come from the database, the member from the
 * verified session (`getUser()`), their name, phone and email from their profile row (403
 * profile_incomplete without a name and phone), and the slot must be one get_available_slots offers.
 *
 * Race safety: two people booking one slot both get past the slot check; the database's
 * no_double_booking exclusion constraint lets exactly one insert through and the other gets
 * 409 SLOT_TAKEN. A retried submission carries the same idempotency key, and the unique key turns
 * the second insert into a replay of the first booking.
 */
export async function handleBooking(request: Request, clinic: ClinicContact): Promise<Response> {
  const body = await readJsonBody(request);
  if (body.error) return body.error;
  const parsed = bookingRequestSchema.safeParse(body.data);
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
  const { website, ...booking } = parsed.data;
  // Honeypot filled: look successful to the bot, store nothing.
  if (website) return json({ ok: true });

  // First, before any database work: a bot never reaches the queries below.
  if (!(await verifyTurnstile(booking.turnstileToken, clientIpFrom(request.headers)))) {
    return json({ ok: false, code: "turnstile_failed", message: BOT_CHECK_FAILED_MESSAGE }, 400);
  }

  // Members only: the booking is theirs (patient_id), with the contact details on their profile.
  const user = await getVerifiedMemberUser();
  // No session, or an address that was never confirmed: both are "not signed in".
  if (!user) {
    return json(
      { ok: false, code: "unauthorized", message: "Please log in to book a consultation." },
      401,
    );
  }

  try {
    // bookings.patient_id references profiles: recreate the member's row if it was deleted.
    // Name, phone and email come from this row, never from the request body.
    const { row: profile } = await syncProfileFromAuth(user);
    const name = profile?.fullName?.trim() ?? "";
    const phone = bookingPhone(profile?.phone ?? "");
    // A name or phone the bookings CHECKs would refuse (2-120 and 10-16 characters) counts as
    // missing, so the member is sent to fix their profile instead of getting a generic 400.
    const fits = name.length >= 2 && name.length <= 120 && phone.length >= 10 && phone.length <= 16;
    // Account-wide consent to the current Terms (403 consent_required without it), on top of the
    // per-booking checkbox validated above.
    const hasConsent = await hasActiveConsent(user.id);
    const denied = memberAccessDenied(resolveMemberStatus(fits, hasConsent));
    if (denied) return denied;
    const email = profile?.email?.trim() || user.email || null;

    const existing = await findByIdempotencyKey(booking.idempotencyKey);
    if (existing) return replay(existing, booking, user.id);

    if (clinicDateOf(booking.startsAt) !== booking.date) {
      return json(
        {
          ok: false,
          message: "Please check the highlighted fields.",
          fieldErrors: { startsAt: ["Please choose a time on the selected date"] },
        },
        400,
      );
    }
    const result = await db.transaction(async (tx) => {
      // One booking at a time per member, so parallel requests can't both slip under the limits.
      // Only the limits: the slot itself is guarded by no_double_booking. The caps count by
      // patient_id alone: a phone number is unverified and shared, so keying on it would let one
      // member lock another out.
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${`book:user:${user.id}`}, 0))`,
      );
      // A retry that waited on the lock for its own first attempt: answer with that booking.
      const earlier = await findByIdempotencyKey(booking.idempotencyKey, tx);
      if (earlier) return { kind: "earlier", earlier } as const;

      const [active] = await tx
        .select({ id: profiles.id })
        .from(profiles)
        .where(and(eq(profiles.id, user.id), isNull(profiles.deletedAt)))
        .for("share");
      if (!active) return { kind: "inactive" } as const;

      const [counts] = await tx
        .select({
          upcoming:
            sql<number>`count(*) filter (where ${bookings.status} <> 'cancelled' and ${bookings.startsAt} > clock_timestamp() and (
              ${bookings.status} <> 'pending_payment' or
              public.booking_hold_active(${bookings.holdExpiresAt})
            ))`.mapWith(Number),
          lastDay:
            sql<number>`count(*) filter (where ${bookings.createdAt} > now() - interval '24 hours')`.mapWith(
              Number,
            ),
        })
        .from(bookings)
        .where(eq(bookings.patientId, user.id));
      if ((counts?.upcoming ?? 0) >= MAX_UPCOMING) {
        return { kind: "limit", limit: "too_many_upcoming" } as const;
      }
      if ((counts?.lastDay ?? 0) >= MAX_PER_DAY) {
        return { kind: "limit", limit: "too_many_today" } as const;
      }

      // shortcut: lock the small calendar tables while reserving a slot; use per-practitioner
      // locks if calendar edits must proceed concurrently with bookings.
      await tx.execute(sql`lock table services, practitioners, practitioner_services,
        availability_rules, availability_exceptions in share mode`);
      const service = await getBookableService(booking.serviceSlug, tx);
      if (!service) return { kind: "service" } as const;
      // The exclusion constraint still sees expired holds until their status is changed.
      await tx.execute(sql`
        update bookings
        set status = 'cancelled', cancelled_at = clock_timestamp(), updated_at = clock_timestamp()
        where practitioner_id = ${service.practitionerId}
          and status = 'pending_payment'
          and not public.booking_hold_active(hold_expires_at)
          and tstzrange(starts_at, ends_at) && tstzrange(
            ${booking.startsAt}::timestamptz,
            ${booking.startsAt}::timestamptz + make_interval(mins => ${service.durationMinutes})
          )
      `);
      const slot = await findSlot(tx, service, booking.date, booking.startsAt);
      if (!slot) return { kind: "slot" } as const;

      const [created] = await tx
        .insert(bookings)
        .values({
          patientId: user.id,
          practitionerId: service.practitionerId,
          serviceId: service.serviceId,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          consultationType: "in_person",
          status: "confirmed",
          paymentMode: "pay_at_clinic",
          holdExpiresAt: null,
          pricePaise: service.pricePaise,
          notes: booking.notes ?? null,
          idempotencyKey: booking.idempotencyKey,
          patientName: name,
          patientPhone: phone,
          patientEmail: email,
          consentAt: sql`now()`,
        })
        .returning({
          id: bookings.id,
          reference: bookings.reference,
          patientEmail: bookings.patientEmail,
          notes: bookings.notes,
        });
      return { kind: "created", created, service, slot } as const;
    });

    if (result.kind === "inactive")
      return json(
        { ok: false, code: "unauthorized", message: "Please log in to book a consultation." },
        401,
      );
    if (result.kind === "slot") return await slotTakenOrReplay(booking, user.id);
    if (result.kind === "service") {
      return json(
        {
          ok: false,
          code: "service_unavailable",
          message: "That service can't be booked online right now.",
          fieldErrors: { serviceSlug: ["Please choose another service"] },
        },
        400,
      );
    }
    if (result.kind === "earlier") return replay(result.earlier, booking, user.id);
    if (result.kind === "limit") {
      return json(
        {
          ok: false,
          code: result.limit,
          message:
            result.limit === "too_many_upcoming"
              ? `You already have ${MAX_UPCOMING} upcoming bookings. Please call the clinic to book more.`
              : "You've made several bookings today. Please call the clinic or try again tomorrow.",
        },
        429,
      );
    }

    const { created, service, slot } = result;
    // Committed: the emails go out after the response and cannot fail or delay it. Everything in
    // them is the stored booking; a replay (above) never gets here, so nobody is emailed twice.
    after(() =>
      sendBookingNotifications(
        {
          userId: user.id,
          bookingId: created.id,
          reference: created.reference,
          patientName: name,
          patientPhone: phone,
          patientEmail: created.patientEmail,
          serviceName: service.name,
          startsAt: slot.startsAt,
          hasNotes: Boolean(created.notes?.trim()),
        },
        clinic,
      ),
    );

    const confirmation: BookingConfirmation = {
      reference: created.reference,
      serviceName: service.name,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
    };
    return json({ ok: true, booking: confirmation }, 201);
  } catch (error) {
    const code = dbErrorCode(error);
    const constraint = dbErrorConstraint(error);
    if (code === "23P01" || (code === "23505" && constraint === IDEMPOTENCY_CONSTRAINT)) {
      // Either a retry of this submission that raced its first attempt (the first one won, with
      // this same key), or someone else got the slot.
      try {
        return await slotTakenOrReplay(booking, user.id);
      } catch (lookupError) {
        console.error("[api/book] replay lookup failed:", dbErrorCode(lookupError) ?? "unknown");
        return json(
          { ok: false, message: "Something went wrong on our side. Please try again." },
          500,
        );
      }
    }
    if (code === "23514") {
      return json({ ok: false, message: "Please check your details and try again." }, 400);
    }
    // Codes and constraint names only: messages can echo submitted names, phones or emails.
    console.error("[api/book] booking failed:", code ?? "unknown", constraint ?? "");
    return json({ ok: false, message: "Something went wrong on our side. Please try again." }, 500);
  }
}
