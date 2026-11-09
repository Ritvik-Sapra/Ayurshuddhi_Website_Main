import { expect, test, type BrowserContext } from "./support/browser";
import { randomUUID } from "node:crypto";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";
import { bookingRows, notificationRows, seedBookableService, seedMember } from "./support/db";
import { emailsTo } from "./support/emails";
import { newTestUser, signIn, type TestUser } from "./support/session";
import { CLINIC_INBOX } from "./support/site";
import { TURNSTILE_TOKEN } from "./support/turnstile";

// Booking and contact emails. "Resend" is the mock in tests/e2e/support/mock-supabase.mjs: nothing
// leaves the machine. Every clinic alert goes to one shared inbox, so a test finds its own by the
// booking reference (or a unique message) in the body.

const randomPhone = () => `+919${String(Math.floor(Math.random() * 1e9)).padStart(9, "0")}`;

async function memberContext(
  context: BrowserContext,
  baseURL: string | undefined,
  user: TestUser,
  fullName = "Notified Member",
) {
  await seedMember(user, { fullName, phone: randomPhone() });
  await signIn(context, baseURL!, user);
  return context.request;
}

/** Books the service's first slot as the signed-in member; returns the response body and service. */
async function book(request: BrowserContext["request"], extra: Record<string, unknown> = {}) {
  const service = await seedBookableService();
  const date = addDays(clinicToday(), 3);
  const query = new URLSearchParams({
    practitionerId: service.practitionerId,
    serviceId: service.serviceId,
    date,
  });
  const { slots } = await (await request.get(`/api/availability?${query}`)).json();
  const response = await request.post("/api/book", {
    data: {
      serviceSlug: service.slug,
      date,
      startsAt: slots[0].starts_at,
      consent: true,
      turnstileToken: TURNSTILE_TOKEN,
      idempotencyKey: randomUUID(),
      ...extra,
    },
  });
  return { response, service, body: await response.json() };
}

const alertsFor = async (reference: string) =>
  (await emailsTo(CLINIC_INBOX)).filter((email) => email.text.includes(reference));

test.describe("booking emails", () => {
  test("a booking sends one clinic alert and one patient confirmation", async ({
    context,
    baseURL,
  }) => {
    const user = newTestUser();
    const request = await memberContext(context, baseURL, user);
    const { response, service, body } = await book(request, { notes: "private health detail" });
    expect(response.status()).toBe(201);
    const reference: string = body.booking.reference;

    await expect.poll(async () => (await emailsTo(user.email)).length).toBe(1);
    await expect.poll(async () => (await alertsFor(reference)).length).toBe(1);

    const [alert] = await alertsFor(reference);
    expect(alert.to).toEqual([CLINIC_INBOX]);
    expect(alert.subject).toBe("New booking");
    expect(alert.html).toBeFalsy();
    expect(alert.text).toContain("Notified Member");
    expect(alert.text).toContain(service.name);
    expect(alert.text).toMatch(/Time: \d{1,2}:\d{2} (AM|PM) IST/);

    const [confirmation] = await emailsTo(user.email);
    expect(confirmation.subject).toBe("Your AyurShuddhi Wellness booking");
    expect(confirmation.html).toBeFalsy();
    expect(confirmation.text).toContain(reference);
    expect(confirmation.text).toContain(service.name);
    expect(confirmation.text).toContain("pay at the clinic");
    expect(confirmation.text).toContain("+91 8510049114");
    expect(confirmation.text).toContain("Sector 36");

    // Both outcomes are logged against the booking.
    await expect
      .poll(async () => (await notificationRows(user.id)).map((row) => row.template).sort())
      .toEqual(["booking_clinic_alert", "booking_confirmation"]);
  });

  test("booking notes never appear in the clinic alert", async ({ context, baseURL }) => {
    const request = await memberContext(context, baseURL, newTestUser());
    const { body } = await book(request, { notes: "SECRET-HEALTH-NOTE diabetes" });
    const reference: string = body.booking.reference;

    await expect.poll(async () => (await alertsFor(reference)).length).toBe(1);
    const [alert] = await alertsFor(reference);
    expect(alert.text).not.toContain("SECRET-HEALTH-NOTE");
    expect(alert.text).toContain("Notes: The patient left notes");
  });

  test("a hostile name stays plain text and cannot inject a header", async ({
    context,
    baseURL,
  }) => {
    const hostile = "<script>alert(1)</script>\r\nBcc: x@evil.com";
    const user = newTestUser();
    const request = await memberContext(context, baseURL, user, hostile);
    const { response, body } = await book(request);
    expect(response.status()).toBe(201);

    await expect.poll(async () => (await alertsFor(body.booking.reference)).length).toBe(1);
    const [alert] = await alertsFor(body.booking.reference);
    await expect.poll(async () => (await emailsTo(user.email)).length).toBe(1);
    const [confirmation] = await emailsTo(user.email);
    for (const email of [alert, confirmation]) {
      expect(email.html).toBeFalsy();
      expect(email.text).toContain("<script>alert(1)</script>");
      expect(email.subject).not.toMatch(/[\r\n]|script|evil/);
      expect(email.to.join()).not.toContain("evil");
    }
    expect(await emailsTo("x@evil.com")).toHaveLength(0);
  });

  test("a failing send still returns success and the booking is stored", async ({
    context,
    baseURL,
  }) => {
    // The Resend mock rejects recipients that start "failmail".
    const user = newTestUser({ email: `failmail-${randomUUID().slice(0, 8)}@example.com` });
    const request = await memberContext(context, baseURL, user);
    const { response, service, body } = await book(request);
    expect(response.status()).toBe(201);
    expect(body.ok).toBe(true);
    expect(await bookingRows(service.serviceId)).toHaveLength(1);

    // The clinic alert still goes out; the rejected patient email is logged as failed, code only.
    await expect.poll(async () => (await alertsFor(body.booking.reference)).length).toBe(1);
    await expect
      .poll(async () => (await notificationRows(user.id)).map((row) => row.status).sort())
      .toEqual(["failed", "sent"]);
    const failed = (await notificationRows(user.id)).find((row) => row.status === "failed");
    expect(failed?.error).toBe("validation_error");
    expect(await emailsTo(user.email)).toHaveLength(0);
  });
});

test.describe("contact email", () => {
  const message = (overrides: Record<string, unknown> = {}) => ({
    fullName: "Contact Sender",
    email: "sender@example.com",
    phone: "+91 98765 43210",
    subject: "General Inquiry",
    message: `Hello, a question about Panchakarma. ${randomUUID()}`,
    turnstileToken: TURNSTILE_TOKEN,
    ...overrides,
  });

  test("a message sends one email to the clinic with reply_to set to the sender", async ({
    context,
    baseURL,
  }) => {
    const request = await memberContext(context, baseURL, newTestUser());
    const data = message();
    expect((await request.post("/api/contact", { data })).status()).toBe(200);

    await expect
      .poll(
        async () =>
          (await emailsTo(CLINIC_INBOX)).filter((e) => e.text.includes(data.message)).length,
      )
      .toBe(1);
    const email = (await emailsTo(CLINIC_INBOX)).find((e) => e.text.includes(data.message))!;
    expect(email.subject).toBe("New contact message");
    expect(email.reply_to).toBe(data.email);
    expect(email.html).toBeFalsy();
    for (const part of ["Contact Sender", data.email, data.phone])
      expect(email.text).toContain(part);
  });

  test("a name with a line break is refused and nothing is sent", async ({ context, baseURL }) => {
    const request = await memberContext(context, baseURL, newTestUser());
    const data = message({ fullName: "Eve\r\nBcc: x@evil.com" });
    expect((await request.post("/api/contact", { data })).status()).toBe(400);
    expect(
      (await emailsTo(CLINIC_INBOX)).filter((email) => email.text.includes(data.message)),
    ).toHaveLength(0);
  });
});
