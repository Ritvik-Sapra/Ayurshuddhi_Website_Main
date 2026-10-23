import "server-only";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { dbErrorCode, dbErrorConstraint } from "@ayurshuddhi/db/errors";
import { bookings, profiles, services } from "@ayurshuddhi/db/schema";
import { isoUtc } from "@ayurshuddhi/db/sql";
import { json } from "@/backend/handlers/http";
import { getBookableService, type BookableService } from "@/backend/services/bookableServices";
import { syncProfileFromAuth } from "@/backend/services/profile";
import { clientIp, verifyTurnstile } from "@/backend/services/spam";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { BOT_CHECK_FAILED_MESSAGE } from "@ayurshuddhi/shared/constants";
import { botCheckMissing } from "@ayurshuddhi/shared/schemas/turnstile";
import { clinicDateOf } from "@ayurshuddhi/shared/dates";
import {
  SLOT_TAKEN,
  bookingRequestSchema,
  type BookingConfirmation,
  type BookingRequest,
} from "@ayurshuddhi/shared/schemas/bookingRequest";

/** A phone number (or member) may hold this many upcoming bookings at once... */
const MAX_UPCOMING = 2;
/** ...and make this many bookings in any 24 hours, cancelled ones included. */
const MAX_PER_DAY = 5;

const IDEMPOTENCY_CONSTRAINT = "bookings_idempotency_key_key";

const sameInstant = (a: string, b: string) => Date.parse(a) === Date.parse(b);

/** `db` or a transaction: anything that can run a select. */
type Executor = Pick<typeof db, "select">;

/** The booking already made with this idempotency key, if any, with what the confirmation shows. */
async function findByIdempotencyKey(key: string, executor: Executor = db) {
  const [row] = await executor
    .select({
      reference: bookings.reference,
      patientPhone: bookings.patientPhone,
      serviceName: services.name,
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
 * booking again, but only when it is for the same phone and start time. Anything else reusing the
 * key is refused, so a key can never be used to read someone else's booking.
 */
function replay(
  existing: NonNullable<Awaited<ReturnType<typeof findByIdempotencyKey>>>,
  request: BookingRequest,
): Response {
  if (
    existing.patientPhone !== request.phone ||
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
async function slotTakenOrReplay(request: BookingRequest): Promise<Response> {
  const existing = await findByIdempotencyKey(request.idempotencyKey);
  return existing ? replay(existing, request) : json({ ok: false, ...SLOT_TAKEN }, 409);
}

/**
 * The slot starting at `startsAt`, if get_available_slots offers it for this service's
 * practitioner on `date`. Input validation only: two people can both pass this at once, and the
 * no_double_booking constraint decides between them at insert.
 */
async function findSlot(service: BookableService, date: string, startsAt: string) {
  const rows = await db.execute<{ starts_at: string; ends_at: string }>(sql`
    select
      to_char(starts_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as starts_at,
      to_char(ends_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as ends_at
    from get_available_slots(${service.practitionerId}::uuid, ${service.serviceId}::uuid, ${date}::date)
    where starts_at = ${startsAt}::timestamptz
    limit 1
  `);
  const [slot] = Array.from(rows);
  return slot ? { startsAt: slot.starts_at, endsAt: slot.ends_at } : undefined;
}

/**
 * POST /api/book: books a consultation for a guest or a signed-in member, paid in cash at the
 * clinic. Everything that matters is decided here, never taken from the client: the service,
 * price, duration, practitioner and end time come from the database, the member from the
 * verified session (`getUser()`), and the slot must be one get_available_slots offers.
 *
 * Race safety: two people booking one slot both get past the slot check; the database's
 * no_double_booking exclusion constraint lets exactly one insert through and the other gets
 * 409 SLOT_TAKEN. A retried submission carries the same idempotency key, and the unique key turns
 * the second insert into a replay of the first booking.
 */
export async function handleBooking(request: Request): Promise<Response> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ ok: false, message: "Invalid request." }, 400);
  }

  const parsed = bookingRequestSchema.safeParse(payload);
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
  if (!(await verifyTurnstile(booking.turnstileToken, clientIp(request)))) {
    return json({ ok: false, code: "turnstile_failed", message: BOT_CHECK_FAILED_MESSAGE }, 400);
  }

  // Optional: guests book too. When signed in, the booking is theirs (patient_id).
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  try {
    const existing = await findByIdempotencyKey(booking.idempotencyKey);
    if (existing) return replay(existing, booking);

    const service = await getBookableService(booking.serviceSlug);
    if (!service) {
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
    const slot = await findSlot(service, booking.date, booking.startsAt);
    if (!slot) return await slotTakenOrReplay(booking);

    // bookings.patient_id references profiles: recreate the member's row if it was deleted.
    if (user) await syncProfileFromAuth(user);

    const result = await db.transaction(async (tx) => {
      // One booking at a time per phone number (and member), so parallel requests can't both
      // slip under the limits. Only the limits: the slot itself is guarded by no_double_booking.
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${`book:phone:${booking.phone}`}, 0))`,
      );
      if (user) {
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtextextended(${`book:user:${user.id}`}, 0))`,
        );
      }
      // A retry that waited on the lock for its own first attempt: answer with that booking.
      const earlier = await findByIdempotencyKey(booking.idempotencyKey, tx);
      if (earlier) return { kind: "earlier", earlier } as const;

      const holder = user
        ? or(eq(bookings.patientPhone, booking.phone), eq(bookings.patientId, user.id))
        : eq(bookings.patientPhone, booking.phone);
      const [counts] = await tx
        .select({
          upcoming:
            sql<number>`count(*) filter (where ${bookings.status} <> 'cancelled' and ${bookings.startsAt} > now())`.mapWith(
              Number,
            ),
          lastDay:
            sql<number>`count(*) filter (where ${bookings.createdAt} > now() - interval '24 hours')`.mapWith(
              Number,
            ),
        })
        .from(bookings)
        .where(holder);
      if ((counts?.upcoming ?? 0) >= MAX_UPCOMING) {
        return { kind: "limit", limit: "too_many_upcoming" } as const;
      }
      if ((counts?.lastDay ?? 0) >= MAX_PER_DAY) {
        return { kind: "limit", limit: "too_many_today" } as const;
      }

      const [created] = await tx
        .insert(bookings)
        .values({
          patientId: user?.id ?? null,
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
          patientName: booking.name,
          patientPhone: booking.phone,
          patientEmail: booking.email ?? null,
          consentAt: sql`now()`,
        })
        .returning({ reference: bookings.reference });

      if (user) {
        // Keep the number on the member's profile if they have none yet.
        await tx
          .update(profiles)
          .set({ phone: booking.phone })
          .where(
            and(
              eq(profiles.id, user.id),
              or(isNull(profiles.phone), sql`btrim(${profiles.phone}) = ''`),
            ),
          );
      }
      return { kind: "created", reference: created.reference } as const;
    });

    if (result.kind === "earlier") return replay(result.earlier, booking);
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

    const confirmation: BookingConfirmation = {
      reference: result.reference,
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
        return await slotTakenOrReplay(booking);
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
