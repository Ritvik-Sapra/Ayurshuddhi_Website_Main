import { expect, test, type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";
import {
  blockDay,
  bookingRows,
  profileRow,
  seedBookableService,
  seedBookingRow,
  seedMember,
} from "./support/db";
import { newTestUser, signIn } from "./support/session";
import { TURNSTILE_TOKEN } from "./support/turnstile";

// Real POST /api/book requests against the throwaway local Postgres (tests/e2e/support/test-db.mjs)
// and the Supabase Auth mock; never the live database. Every test books with a practitioner and
// service of its own, so tests running in parallel never compete for a slot.

type Service = Awaited<ReturnType<typeof seedBookableService>>;
type Slot = { starts_at: string; ends_at: string };

const day = () => addDays(clinicToday(), 3);
/** A random Indian mobile, so per-phone limits never carry over between tests. */
const randomPhone = () => `+919${String(Math.floor(Math.random() * 1e9)).padStart(9, "0")}`;

async function slots(request: APIRequestContext, service: Service, date = day()): Promise<Slot[]> {
  const query = new URLSearchParams({
    practitionerId: service.practitionerId,
    serviceId: service.serviceId,
    date,
  });
  const response = await request.get(`/api/availability?${query}`);
  expect(response.status()).toBe(200);
  return (await response.json()).slots;
}

function payload(service: Service, slot: Slot, overrides: Record<string, unknown> = {}) {
  return {
    serviceSlug: service.slug,
    date: day(),
    startsAt: slot.starts_at,
    name: "Api Guest",
    phone: randomPhone(),
    email: `guest-${randomUUID().slice(0, 8)}@example.com`,
    consent: true,
    turnstileToken: TURNSTILE_TOKEN,
    idempotencyKey: randomUUID(),
    ...overrides,
  };
}

test.describe("GET /api/availability/days", () => {
  test("lists today and the next 13 days, each with whether a slot is open", async ({
    request,
  }) => {
    const service = await seedBookableService();
    const closed = addDays(clinicToday(), 2);
    await blockDay(service.practitionerId, closed);
    const query = new URLSearchParams({
      practitionerId: service.practitionerId,
      serviceId: service.serviceId,
    });

    const response = await request.get(`/api/availability/days?${query}`);
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toBe("no-store");
    const { days } = await response.json();
    expect(days.map((day: { date: string }) => day.date)).toEqual(
      Array.from({ length: 14 }, (_, offset) => addDays(clinicToday(), offset)),
    );
    // Open 09:00-18:00 every day, except the blocked one.
    expect(days[1].hasSlots).toBe(true);
    expect(days[2].hasSlots).toBe(false);
    expect(days[13].hasSlots).toBe(true);

    const invalid = await request.get("/api/availability/days?practitionerId=nope");
    expect(invalid.status()).toBe(400);
  });
});

test.describe("POST /api/book race safety", () => {
  test("two people booking one slot at once: exactly one 201, one 409, one row", async ({
    request,
  }) => {
    const service = await seedBookableService();
    const [slot] = await slots(request, service);

    const [first, second] = await Promise.all([
      request.post("/api/book", { data: payload(service, slot) }),
      request.post("/api/book", { data: payload(service, slot) }),
    ]);
    expect([first.status(), second.status()].sort()).toEqual([201, 409]);
    const loser = first.status() === 409 ? first : second;
    expect(await loser.json()).toEqual({
      ok: false,
      code: "SLOT_TAKEN",
      message: "That slot was just taken. Please pick another time.",
    });
    expect(await bookingRows(service.serviceId)).toHaveLength(1);
    // The slot is gone from the list.
    expect((await slots(request, service)).map((s) => s.starts_at)).not.toContain(slot.starts_at);
  });

  test("the same submission sent twice (same key): one row, the same reference both times", async ({
    request,
  }) => {
    const service = await seedBookableService();
    const [slot] = await slots(request, service);
    const data = payload(service, slot);

    const responses = await Promise.all([
      request.post("/api/book", { data }),
      request.post("/api/book", { data }),
    ]);
    expect(responses.map((r) => r.status()).sort()).toEqual([200, 201]);
    const bodies = await Promise.all(responses.map((r) => r.json()));
    expect(bodies[0].booking.reference).toBeTruthy();
    expect(bodies[1].booking).toEqual(bodies[0].booking);

    // A later retry still answers with the same booking.
    const retry = await request.post("/api/book", { data });
    expect(retry.status()).toBe(200);
    expect((await retry.json()).booking).toEqual(bodies[0].booking);
    expect(await bookingRows(service.serviceId)).toHaveLength(1);
  });

  test("a key reused for a different phone or time is refused", async ({ request }) => {
    const service = await seedBookableService();
    const [slot, other] = await slots(request, service);
    const data = payload(service, slot);
    expect((await request.post("/api/book", { data })).status()).toBe(201);

    const otherTime = await request.post("/api/book", {
      data: { ...data, startsAt: other.starts_at },
    });
    expect(otherTime.status()).toBe(409);
    expect((await otherTime.json()).code).toBe("DUPLICATE_SUBMISSION");
    const otherPhone = await request.post("/api/book", { data: { ...data, phone: randomPhone() } });
    expect(otherPhone.status()).toBe(409);
    expect(await bookingRows(service.serviceId)).toHaveLength(1);
  });
});

test.describe("POST /api/book", () => {
  test("a guest booking: everything priced and timed by the server, only the summary returned", async ({
    request,
  }) => {
    const service = await seedBookableService({ pricePaise: 123400, durationMinutes: 30 });
    const [slot] = await slots(request, service);
    const data = payload(service, slot, {
      notes: "  Wheelchair access please.  ",
      // Ignored: none of these come from the client.
      pricePaise: 1,
      endsAt: "2099-01-01T00:00:00Z",
      practitionerId: randomUUID(),
      status: "completed",
    });

    const response = await request.post("/api/book", { data });
    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body).toEqual({
      ok: true,
      booking: {
        reference: expect.stringMatching(/^[0-9A-F]{8}$/),
        serviceName: service.name,
        startsAt: slot.starts_at,
        endsAt: slot.ends_at,
      },
    });
    expect(Date.parse(slot.ends_at) - Date.parse(slot.starts_at)).toBe(30 * 60_000);

    const [row] = await bookingRows(service.serviceId);
    expect(row).toMatchObject({
      reference: body.booking.reference,
      patient_id: null,
      patient_name: "Api Guest",
      patient_phone: data.phone,
      patient_email: data.email,
      status: "confirmed",
      payment_mode: "pay_at_clinic",
      price_paise: 123400,
      hold_expires_at: null,
      notes: "Wheelchair access please.",
    });
    expect(row.consent_at).not.toBeNull();
    expect(row.ends_at.toISOString()).toBe(new Date(slot.ends_at).toISOString());
  });

  test("refuses missing consent, a time that is not a slot, and a time on another day", async ({
    request,
  }) => {
    const service = await seedBookableService();
    const [slot] = await slots(request, service);

    const noConsent = await request.post("/api/book", {
      data: payload(service, slot, { consent: false }),
    });
    expect(noConsent.status()).toBe(400);
    expect((await noConsent.json()).fieldErrors.consent).toBeTruthy();

    // 03:31 UTC is not on the 45-minute grid.
    const offGrid = await request.post("/api/book", {
      data: payload(service, slot, { startsAt: `${day()}T03:31:00Z` }),
    });
    expect(offGrid.status()).toBe(409);
    expect((await offGrid.json()).code).toBe("SLOT_TAKEN");

    const wrongDay = await request.post("/api/book", {
      data: payload(service, slot, { date: addDays(day(), 1) }),
    });
    expect(wrongDay.status()).toBe(400);

    const unknown = await request.post("/api/book", {
      data: payload(service, slot, { serviceSlug: "no-such-service" }),
    });
    expect(unknown.status()).toBe(400);
    expect(await bookingRows(service.serviceId)).toHaveLength(0);
  });

  test("a phone with 2 upcoming bookings is refused (429)", async ({ request }) => {
    const service = await seedBookableService();
    const phone = randomPhone();
    const tomorrow = new Date(`${addDays(clinicToday(), 1)}T10:00:00+05:30`);
    await seedBookingRow(service, { startsAt: tomorrow, phone });
    await seedBookingRow(service, {
      startsAt: new Date(tomorrow.getTime() + 2 * 3600_000),
      phone,
    });
    const [slot] = await slots(request, service);
    const response = await request.post("/api/book", { data: payload(service, slot, { phone }) });
    expect(response.status()).toBe(429);
    expect((await response.json()).code).toBe("too_many_upcoming");
    expect(await bookingRows(service.serviceId)).toHaveLength(2);
  });

  test("a signed-in member's booking is theirs and saves the phone their profile lacked", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = newTestUser();
    await seedMember(user, { phone: null, consent: "none" });
    await signIn(context, baseURL!, user);
    const service = await seedBookableService();
    const [slot] = await slots(page.request, service);
    const data = payload(service, slot);

    const response = await page.request.post("/api/book", { data });
    expect(response.status()).toBe(201);
    const [row] = await bookingRows(service.serviceId);
    expect(row.patient_id).toBe(user.id);
    expect((await profileRow(user.id))?.phone).toBe(data.phone);
  });
});

test.describe("guest bookings join the account once its email is confirmed", () => {
  test("confirming the email links bookings with that address only and fills empty profile fields", async ({
    page,
  }) => {
    const service = await seedBookableService();
    const email = `Linked-${randomUUID().slice(0, 8)}@Example.com`;
    const id = randomUUID();
    const start = new Date(`${addDays(clinicToday(), 2)}T11:00:00+05:30`);
    const mine = await seedBookingRow(service, {
      startsAt: start,
      email,
      name: "Guest Name",
      phone: "+919812345678",
    });
    const sameEmailOtherCase = await seedBookingRow(service, {
      startsAt: new Date(start.getTime() + 3600_000),
      email: email.toLowerCase(),
      phone: "+919812345678",
    });
    // Same phone, different email: never linked.
    const notMine = await seedBookingRow(service, {
      startsAt: new Date(start.getTime() + 2 * 3600_000),
      email: "someone-else@example.com",
      phone: "+919812345678",
    });

    await page.goto(
      `/auth/confirm?token_hash=${encodeURIComponent(`valid:${id}:${email}`)}&type=signup`,
    );
    const rows = await bookingRows(service.serviceId);
    const owner = (bookingId: string) => rows.find((row) => row.id === bookingId)?.patient_id;
    expect(owner(mine.id)).toBe(id);
    expect(owner(sameEmailOtherCase.id)).toBe(id);
    expect(owner(notMine.id)).toBeNull();
    // The mock's confirmed user already has a name; only the empty phone is filled in.
    expect(await profileRow(id)).toMatchObject({
      full_name: "Confirmed Member",
      phone: "+919812345678",
    });

    // Idempotent: confirming again changes nothing.
    await page.goto(
      `/auth/confirm?token_hash=${encodeURIComponent(`valid:${id}:${email}`)}&type=signup`,
    );
    expect((await bookingRows(service.serviceId)).map((row) => row.patient_id)).toEqual(
      rows.map((row) => row.patient_id),
    );
  });
});
