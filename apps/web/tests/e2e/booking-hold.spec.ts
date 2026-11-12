import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";
import { expect, test } from "./support/browser";
import { bookingRows, seedBookableService, seedMember } from "./support/db";
import { newTestUser, signIn } from "./support/session";
import { TURNSTILE_TOKEN } from "./support/turnstile";

let sql: ReturnType<typeof postgres>;
test.beforeEach(() => {
  sql = postgres("postgres://postgres:postgres@127.0.0.1:54330/postgres", { max: 1 });
});
test.afterEach(() => sql.end());

test("one SQL predicate owns the exact hold-expiry boundary for every caller", async () => {
  // statement_timestamp() is identical inside the predicate and this query: no wall-clock race.
  const [states] = await sql`
    select
      public.booking_hold_active(statement_timestamp() + interval '1 microsecond') as before_expiry,
      public.booking_hold_active(statement_timestamp()) as at_expiry,
      public.booking_hold_active(statement_timestamp() - interval '1 microsecond') as after_expiry,
      public.booking_hold_active(null) as no_expiry
  `;
  expect(states).toEqual({
    before_expiry: true,
    at_expiry: false,
    after_expiry: false,
    no_expiry: true,
  });

  const [availability] = await sql`
    select pg_get_functiondef('public.get_available_slots(uuid,uuid,date)'::regprocedure) as definition
  `;
  expect(availability.definition).toContain("public.booking_hold_active(b.hold_expires_at)");
  const handler = readFileSync(resolve(__dirname, "../../src/backend/handlers/book.ts"), "utf8");
  expect(handler.match(/public\.booking_hold_active\(/g)).toHaveLength(2);
  expect(handler).not.toMatch(/(?:holdExpiresAt\}|hold_expires_at)\s*<=/);
});

test("expired holds consume neither slots nor the member's upcoming-booking allowance", async ({
  context,
  baseURL,
}) => {
  const user = newTestUser();
  await seedMember(user);
  await signIn(context, baseURL!, user);
  const service = await seedBookableService();
  const date = addDays(clinicToday(), 3);
  const query = new URLSearchParams({
    practitionerId: service.practitionerId,
    serviceId: service.serviceId,
    date,
  });
  const inventory = await (await context.request.get(`/api/availability?${query}`)).json();
  const slots = inventory.slots as { starts_at: string; ends_at: string }[];
  expect(slots.length).toBeGreaterThanOrEqual(2);
  for (const slot of slots.slice(0, 2)) {
    await sql`insert into bookings (
      patient_id, practitioner_id, service_id, starts_at, ends_at, consultation_type,
      payment_mode, status, price_paise, hold_expires_at
    ) values (${user.id}, ${service.practitionerId}, ${service.serviceId},
      ${slot.starts_at}::timestamptz, ${slot.ends_at}::timestamptz, 'in_person',
      'online', 'pending_payment', 10000, statement_timestamp())`;
  }
  const available = await (await context.request.get(`/api/availability?${query}`)).json();
  expect(available.slots).toEqual(expect.arrayContaining(slots.slice(0, 2)));

  const booked = await context.request.post("/api/book", {
    data: {
      serviceSlug: service.slug,
      date,
      startsAt: slots[0].starts_at,
      consent: true,
      turnstileToken: TURNSTILE_TOKEN,
      idempotencyKey: randomUUID(),
    },
  });
  expect(booked.status(), await booked.text()).toBe(201);
  const rows = await bookingRows(service.serviceId);
  expect(rows.filter((row) => row.status === "cancelled")).toHaveLength(1);
  expect(rows.filter((row) => row.status === "confirmed")).toHaveLength(1);
});
