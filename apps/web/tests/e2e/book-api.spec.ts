import { expect, test, type APIRequestContext, type BrowserContext } from "./support/browser";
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
// and the Supabase Auth mock; never the live database. Only signed-in members with a complete
// profile (name + phone) book: their name, phone and email come from the profile, never the body.
// Every test books with a practitioner and service of its own, and every member has a phone of
// their own, so tests running in parallel never compete for a slot or a per-phone limit.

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

/**
 * A member with a profile, signed in on `context` (so `request` carries their session cookie).
 * Pass `fullName: null` or `phone: null` for an incomplete profile.
 */
async function signedInMember(
  context: BrowserContext,
  baseURL: string | undefined,
  {
    fullName = "Profile Member",
    phone = randomPhone(),
    consent,
  }: {
    fullName?: string | null;
    phone?: string | null;
    consent?: "none" | "withdrawn" | "outdated";
  } = {},
) {
  const user = newTestUser({ fullName: fullName ?? undefined });
  await seedMember(user, { fullName, phone, consent });
  await signIn(context, baseURL!, user);
  return { user, fullName, phone, request: context.request };
}

function payload(service: Service, slot: Slot, overrides: Record<string, unknown> = {}) {
  return {
    serviceSlug: service.slug,
    date: day(),
    startsAt: slot.starts_at,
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
    // Edge-cached briefly (unlike the per-slot list, which stays no-store after a 409).
    expect(response.headers()["cache-control"]).toBe(
      "public, s-maxage=30, stale-while-revalidate=30",
    );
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
    // Only the success response is cached.
    expect(invalid.headers()["cache-control"]).toBe("no-store");
  });
});

test.describe("POST /api/book race safety", () => {
  test("two members booking one slot at once: exactly one 201, one 409, one row", async ({
    browser,
    context,
    baseURL,
  }) => {
    const service = await seedBookableService();
    const first = await signedInMember(context, baseURL);
    const otherContext = await browser.newContext({ baseURL });
    try {
      const second = await signedInMember(otherContext, baseURL);
      const [slot] = await slots(first.request, service);

      const [one, two] = await Promise.all([
        first.request.post("/api/book", { data: payload(service, slot) }),
        second.request.post("/api/book", { data: payload(service, slot) }),
      ]);
      expect([one.status(), two.status()].sort()).toEqual([201, 409]);
      const loser = one.status() === 409 ? one : two;
      expect(await loser.json()).toEqual({
        ok: false,
        code: "SLOT_TAKEN",
        message: "That slot was just taken. Please pick another time.",
      });
      expect(await bookingRows(service.serviceId)).toHaveLength(1);
      // The slot is gone from the list.
      expect((await slots(first.request, service)).map((s) => s.starts_at)).not.toContain(
        slot.starts_at,
      );
    } finally {
      await otherContext.close();
    }
  });

  test("the same submission sent twice (same key): one row, the same reference both times", async ({
    context,
    baseURL,
  }) => {
    const service = await seedBookableService();
    const { request } = await signedInMember(context, baseURL);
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

  test("a key reused for a different time is refused", async ({ context, baseURL }) => {
    const service = await seedBookableService();
    const { request } = await signedInMember(context, baseURL);
    const [slot, other] = await slots(request, service);
    const data = payload(service, slot);
    expect((await request.post("/api/book", { data })).status()).toBe(201);

    const otherTime = await request.post("/api/book", {
      data: { ...data, startsAt: other.starts_at },
    });
    expect(otherTime.status()).toBe(409);
    expect((await otherTime.json()).code).toBe("DUPLICATE_SUBMISSION");
    expect(await bookingRows(service.serviceId)).toHaveLength(1);
  });

  test("another member cannot read a booking by reusing its key", async ({
    browser,
    context,
    baseURL,
  }) => {
    const service = await seedBookableService();
    const owner = await signedInMember(context, baseURL);
    const [slot] = await slots(owner.request, service);
    const data = payload(service, slot);
    expect((await owner.request.post("/api/book", { data })).status()).toBe(201);

    const otherContext = await browser.newContext({ baseURL });
    try {
      const thief = await signedInMember(otherContext, baseURL);
      const response = await thief.request.post("/api/book", { data });
      expect(response.status()).toBe(409);
      const body = await response.json();
      expect(body.code).toBe("DUPLICATE_SUBMISSION");
      expect(body.booking).toBeUndefined();
      expect(await bookingRows(service.serviceId)).toHaveLength(1);
    } finally {
      await otherContext.close();
    }
  });
});

test.describe("POST /api/book", () => {
  test("logged out: 401 and nothing is stored, even for a key that already booked", async ({
    request,
    context,
    baseURL,
  }) => {
    const service = await seedBookableService();
    const [slot] = await slots(request, service);
    // Whatever contact details a (legacy) client still sends make no difference.
    const data = payload(service, slot, {
      name: "Anon Visitor",
      phone: randomPhone(),
      email: "anon@example.com",
    });

    const response = await request.post("/api/book", { data });
    expect(response.status()).toBe(401);
    expect(await response.json()).toMatchObject({ ok: false, code: "unauthorized" });
    expect(await bookingRows(service.serviceId)).toHaveLength(0);

    // Once a member has booked with that key, a logged-out retry still learns nothing about it.
    const member = await signedInMember(context, baseURL);
    expect((await member.request.post("/api/book", { data })).status()).toBe(201);
    const retry = await request.post("/api/book", { data });
    expect(retry.status()).toBe(401);
    expect((await retry.json()).booking).toBeUndefined();
    expect(await bookingRows(service.serviceId)).toHaveLength(1);
  });

  test("a member whose email is not confirmed is treated as logged out (401)", async ({
    context,
    baseURL,
  }) => {
    const service = await seedBookableService();
    const user = newTestUser({ emailConfirmed: false });
    await seedMember(user, { phone: randomPhone() });
    await signIn(context, baseURL!, user);
    const [slot] = await slots(context.request, service);

    const response = await context.request.post("/api/book", { data: payload(service, slot) });
    expect(response.status()).toBe(401);
    expect(await response.json()).toMatchObject({ ok: false, code: "unauthorized" });
    expect(await bookingRows(service.serviceId)).toHaveLength(0);
  });

  test("a member's booking: everything priced and timed by the server, only the summary returned", async ({
    context,
    baseURL,
  }) => {
    const service = await seedBookableService({ pricePaise: 123400, durationMinutes: 30 });
    const member = await signedInMember(context, baseURL);
    const [slot] = await slots(member.request, service);
    const data = payload(service, slot, {
      notes: "  Wheelchair access please.  ",
      // Ignored: none of these come from the client.
      pricePaise: 1,
      endsAt: "2099-01-01T00:00:00Z",
      practitionerId: randomUUID(),
      status: "completed",
    });

    const response = await member.request.post("/api/book", { data });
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
      patient_id: member.user.id,
      patient_name: member.fullName,
      patient_phone: member.phone,
      patient_email: member.user.email,
      status: "confirmed",
      payment_mode: "pay_at_clinic",
      price_paise: 123400,
      hold_expires_at: null,
      notes: "Wheelchair access please.",
    });
    expect(row.consent_at).not.toBeNull();
    expect(row.ends_at.toISOString()).toBe(new Date(slot.ends_at).toISOString());
  });

  test("a member's booking ignores any name, phone or email in the body", async ({
    context,
    baseURL,
  }) => {
    const service = await seedBookableService();
    const member = await signedInMember(context, baseURL, { fullName: "Real Profile Name" });
    const [slot] = await slots(member.request, service);
    const impostorPhone = randomPhone();

    const response = await member.request.post("/api/book", {
      data: payload(service, slot, {
        name: "Someone Else",
        phone: impostorPhone,
        email: "someone-else@example.com",
      }),
    });
    expect(response.status()).toBe(201);

    // Stored exactly as on the profile, and the profile itself is left alone.
    const profile = await profileRow(member.user.id);
    expect(profile).toMatchObject({ full_name: "Real Profile Name", phone: member.phone });
    const [row] = await bookingRows(service.serviceId);
    expect(row).toMatchObject({
      patient_id: member.user.id,
      patient_name: profile?.full_name,
      patient_phone: profile?.phone,
      patient_email: member.user.email,
    });
    expect(row.patient_phone).not.toBe(impostorPhone);
  });

  test("a member without a name or phone on their profile is refused (403) before anything is stored", async ({
    browser,
    context,
    baseURL,
  }) => {
    const service = await seedBookableService();
    const noPhone = await signedInMember(context, baseURL, { phone: null });
    const [slot] = await slots(noPhone.request, service);

    const phoneResponse = await noPhone.request.post("/api/book", {
      data: payload(service, slot, { phone: randomPhone() }),
    });
    expect(phoneResponse.status()).toBe(403);
    expect(await phoneResponse.json()).toMatchObject({ ok: false, code: "profile_incomplete" });
    // The phone sent in the body does not fill the gap.
    expect((await profileRow(noPhone.user.id))?.phone).toBeNull();

    const otherContext = await browser.newContext({ baseURL });
    try {
      const noName = await signedInMember(otherContext, baseURL, { fullName: null });
      const nameResponse = await noName.request.post("/api/book", {
        data: payload(service, slot, { name: "Typed In Body" }),
      });
      expect(nameResponse.status()).toBe(403);
      expect(await nameResponse.json()).toMatchObject({ ok: false, code: "profile_incomplete" });
    } finally {
      await otherContext.close();
    }
    expect(await bookingRows(service.serviceId)).toHaveLength(0);
  });

  test("a member without current consent to the Terms is refused (403) before anything is stored", async ({
    browser,
    context,
    baseURL,
  }) => {
    const service = await seedBookableService();
    const none = await signedInMember(context, baseURL, { consent: "none" });
    const [slot] = await slots(none.request, service);
    const response = await none.request.post("/api/book", { data: payload(service, slot) });
    expect(response.status()).toBe(403);
    expect(await response.json()).toMatchObject({ ok: false, code: "consent_required" });

    for (const consent of ["withdrawn", "outdated"] as const) {
      const otherContext = await browser.newContext({ baseURL });
      try {
        const member = await signedInMember(otherContext, baseURL, { consent });
        const refused = await member.request.post("/api/book", { data: payload(service, slot) });
        expect(refused.status()).toBe(403);
        expect(await refused.json()).toMatchObject({ ok: false, code: "consent_required" });
      } finally {
        await otherContext.close();
      }
    }
    expect(await bookingRows(service.serviceId)).toHaveLength(0);
  });

  test("a profile phone or name the booking checks would refuse counts as incomplete (403)", async ({
    browser,
    context,
    baseURL,
  }) => {
    const service = await seedBookableService();
    // 8 characters: fine for the profile, outside the 10-16 the booking's phone check allows.
    const shortPhone = await signedInMember(context, baseURL, { phone: "12345678" });
    const [slot] = await slots(shortPhone.request, service);
    const phoneResponse = await shortPhone.request.post("/api/book", {
      data: payload(service, slot),
    });
    expect(phoneResponse.status()).toBe(403);
    expect(await phoneResponse.json()).toMatchObject({ ok: false, code: "profile_incomplete" });

    // 1 character: the booking's name check needs 2-120.
    const otherContext = await browser.newContext({ baseURL });
    try {
      const shortName = await signedInMember(otherContext, baseURL, { fullName: "A" });
      const nameResponse = await shortName.request.post("/api/book", {
        data: payload(service, slot),
      });
      expect(nameResponse.status()).toBe(403);
      expect(await nameResponse.json()).toMatchObject({ ok: false, code: "profile_incomplete" });
    } finally {
      await otherContext.close();
    }
    expect(await bookingRows(service.serviceId)).toHaveLength(0);
  });

  test("refuses missing consent, a time that is not a slot, and a time on another day", async ({
    context,
    baseURL,
  }) => {
    const service = await seedBookableService();
    const { request } = await signedInMember(context, baseURL);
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

  test("a member with 2 upcoming bookings is refused (429)", async ({ context, baseURL }) => {
    const service = await seedBookableService();
    const member = await signedInMember(context, baseURL);
    const tomorrow = new Date(`${addDays(clinicToday(), 1)}T10:00:00+05:30`);
    await seedBookingRow(service, {
      startsAt: tomorrow,
      patientId: member.user.id,
      phone: member.phone!,
    });
    await seedBookingRow(service, {
      startsAt: new Date(tomorrow.getTime() + 2 * 3600_000),
      patientId: member.user.id,
      phone: member.phone!,
    });
    const [slot] = await slots(member.request, service);
    const response = await member.request.post("/api/book", { data: payload(service, slot) });
    expect(response.status()).toBe(429);
    expect((await response.json()).code).toBe("too_many_upcoming");
    expect(await bookingRows(service.serviceId)).toHaveLength(2);
  });

  test("the cap is per account: a member who has another member's phone cannot block them", async ({
    browser,
    context,
    baseURL,
  }) => {
    const service = await seedBookableService();
    const sharedPhone = randomPhone();
    // B has put A's phone in their own profile and is at the cap.
    const memberB = await signedInMember(context, baseURL, { phone: sharedPhone });
    const tomorrow = new Date(`${addDays(clinicToday(), 1)}T10:00:00+05:30`);
    for (const hours of [0, 2]) {
      await seedBookingRow(service, {
        startsAt: new Date(tomorrow.getTime() + hours * 3600_000),
        patientId: memberB.user.id,
        phone: sharedPhone,
      });
    }
    const [slot] = await slots(memberB.request, service);
    const blocked = await memberB.request.post("/api/book", { data: payload(service, slot) });
    expect(blocked.status()).toBe(429);

    const otherContext = await browser.newContext({ baseURL });
    try {
      const memberA = await signedInMember(otherContext, baseURL, { phone: sharedPhone });
      const response = await memberA.request.post("/api/book", { data: payload(service, slot) });
      expect(response.status(), await response.text()).toBe(201);
    } finally {
      await otherContext.close();
    }
  });

  test("a booking's phone snapshot is the canonical form, whichever way the profile spelled it", async ({
    context,
    baseURL,
  }) => {
    const service = await seedBookableService();
    const digits = randomPhone().slice(3);
    const member = await signedInMember(context, baseURL, { phone: `0${digits}` });
    const [slot] = await slots(member.request, service);
    const response = await member.request.post("/api/book", { data: payload(service, slot) });
    expect(response.status(), await response.text()).toBe(201);
    expect((await bookingRows(service.serviceId))[0].patient_phone).toBe(`+91${digits}`);
  });

  test("NUL and invisible characters in the notes are a 400, not a 500, and store nothing", async ({
    context,
    baseURL,
  }) => {
    const service = await seedBookableService();
    const member = await signedInMember(context, baseURL);
    const [slot] = await slots(member.request, service);
    for (const notes of ["a\u0000b", "a\u200bb", "a\u202eb", "a\u0007b", "a\u2028b"]) {
      const response = await member.request.post("/api/book", {
        data: payload(service, slot, { notes }),
      });
      expect(response.status(), JSON.stringify(notes)).toBe(400);
      expect((await response.json()).fieldErrors.notes).toBeTruthy();
    }
    // New lines and tabs are fine in notes.
    const ok = await member.request.post("/api/book", {
      data: payload(service, slot, { notes: "first line\n\tsecond line" }),
    });
    expect(ok.status(), await ok.text()).toBe(201);
    expect(await bookingRows(service.serviceId)).toHaveLength(1);
  });
});
