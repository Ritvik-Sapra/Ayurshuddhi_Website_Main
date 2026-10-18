import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/backend/db/client";
import { availabilityQuerySchema } from "@ayurshuddhi/shared/schemas/availability";

const istDate = (ms: number) =>
  new Date(ms).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export async function getAvailability(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = availabilityQuerySchema.safeParse({
    practitionerId: searchParams.get("practitionerId"),
    serviceId: searchParams.get("serviceId"),
    date: searchParams.get("date"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { practitionerId, serviceId, date } = parsed.data;

  // Only today (IST) up to 60 days ahead
  const today = istDate(Date.now());
  const maxDate = istDate(Date.now() + 60 * 24 * 60 * 60 * 1000);
  if (date < today || date > maxDate) {
    return NextResponse.json({ error: "Date out of range" }, { status: 400 });
  }

  try {
    const rows = await db.execute(sql`
      select
        to_char(starts_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as starts_at,
        to_char(ends_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as ends_at
      from get_available_slots(${practitionerId}::uuid, ${serviceId}::uuid, ${date}::date)
    `);

    return NextResponse.json(
      { slots: Array.from(rows) },
      { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } },
    );
  } catch (error) {
    console.error("availability failed", error);
    return NextResponse.json({ error: "Could not load availability" }, { status: 500 });
  }
}
