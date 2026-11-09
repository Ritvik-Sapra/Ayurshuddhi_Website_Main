import "server-only";
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import {
  availabilityDaysQuerySchema,
  availabilityQuerySchema,
} from "@ayurshuddhi/shared/schemas/availability";
import { bookingDateRange } from "@ayurshuddhi/shared/schemas/bookingRequest";

const NO_STORE = { "Cache-Control": "no-store" };

/** 405 for every method but GET (and OPTIONS below): never cached, and says what is allowed. */
export function availabilityMethodNotAllowed() {
  return NextResponse.json(
    { error: "Method not allowed" },
    { status: 405, headers: { ...NO_STORE, Allow: "GET, OPTIONS" } },
  );
}

/** OPTIONS: nothing to negotiate (same-origin only), but never cached. */
export function availabilityOptions() {
  return new Response(null, { status: 204, headers: { ...NO_STORE, Allow: "GET, OPTIONS" } });
}

function uniqueQuery(request: Request, expected: readonly string[]) {
  const params = new URL(request.url).searchParams;
  if (params.size !== expected.length || expected.some((key) => params.getAll(key).length !== 1)) {
    return null;
  }
  return Object.fromEntries(params);
}

export async function getAvailability(request: Request) {
  const parsed = availabilityQuerySchema.safeParse(
    uniqueQuery(request, ["practitionerId", "serviceId", "date"]),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400, headers: NO_STORE });
  }

  const { practitionerId, serviceId, date } = parsed.data;

  // Only today (IST) up to BOOKING_MAX_DAYS_AHEAD, the range /book and POST /api/book accept.
  const { min, max } = bookingDateRange();
  if (date < min || date > max) {
    return NextResponse.json({ error: "Date out of range" }, { status: 400, headers: NO_STORE });
  }

  try {
    const rows = await db.execute(sql`
      select
        to_char(starts_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as starts_at,
        to_char(ends_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as ends_at
      from get_available_slots(${practitionerId}::uuid, ${serviceId}::uuid, ${date}::date)
    `);

    // Never cached: after a 409 SLOT_TAKEN, /book reloads the slots and must see the booking.
    return NextResponse.json(
      { slots: Array.from(rows) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[api/availability] failed:", dbErrorCode(error) ?? "unknown");
    return NextResponse.json(
      { error: "Could not load availability" },
      { status: 500, headers: NO_STORE },
    );
  }
}

/**
 * GET /api/availability/days: today and the next 13 clinic days, each with whether it has an
 * open slot, for the day picker on /book. One round trip: get_available_slots runs per day
 * inside the query.
 */
export async function getAvailabilityDays(request: Request) {
  const parsed = availabilityDaysQuerySchema.safeParse(
    uniqueQuery(request, ["practitionerId", "serviceId"]),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { practitionerId, serviceId } = parsed.data;
  const { min } = bookingDateRange();
  try {
    const rows = await db.execute(sql`
      select
        to_char(d, 'YYYY-MM-DD') as "date",
        exists (
          select 1 from get_available_slots(${practitionerId}::uuid, ${serviceId}::uuid, d)
        ) as "hasSlots"
      from (select ${min}::date + n as d from generate_series(0, 13) as n) as days
      order by d
    `);

    // Edge-cached briefly: public, same for everyone, and 14 get_available_slots runs per miss.
    return NextResponse.json(
      { days: Array.from(rows) },
      { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=30" } },
    );
  } catch (error) {
    console.error("[api/availability/days] failed:", dbErrorCode(error) ?? "unknown");
    return NextResponse.json(
      { error: "Could not load availability" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
