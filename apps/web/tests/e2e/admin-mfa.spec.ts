import { expect, test, type BrowserContext, type Page } from "./support/browser";
import {
  auditRows,
  bookingById,
  contactMessageRow,
  seedBookableService,
  seedBookingRow,
  seedContactMessage,
  seedMember,
  setBookingStatus,
  setRole,
} from "./support/db";
import { MOCK_SUPABASE_URL, newTestUser, signIn, type TestUser } from "./support/session";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";
import { ADMIN_URL } from "./support/turnstile";

// The admin app (apps/admin, started on :3200 by playwright.config.ts) with the Supabase mock
// (tests/e2e/support/mock-supabase.mjs): the second sign-in step, and the write actions behind it.
// The mock accepts one authenticator code, 123456, and nothing leaves the machine.

const GOOD_CODE = "123456";
const WRONG_CODE_MESSAGE = "That code did not work";

async function adminSession(context: BrowserContext, aal: "aal1" | "aal2") {
  const user: TestUser = { ...newTestUser(), aal };
  await seedMember(user);
  await setRole(user.id, "admin");
  await signIn(context, ADMIN_URL, user);
  return user;
}

const factorsOf = async (userId: string) =>
  (await (await fetch(`${MOCK_SUPABASE_URL}/__mfa-factors?user=${userId}`)).json()).factors as {
    id: string;
    status: string;
  }[];
const seedFactor = (userId: string, status: "verified" | "unverified") =>
  fetch(`${MOCK_SUPABASE_URL}/__mfa-seed?user=${userId}&status=${status}`);

test.describe("the second step gate", () => {
  test("a session without an authenticator code is sent to /mfa from every admin page", async ({
    page,
    context,
  }) => {
    await adminSession(context, "aal1");
    for (const path of ["/", "/bookings", "/messages", "/analytics"]) {
      await page.goto(`${ADMIN_URL}${path}`);
      await expect(page, path).toHaveURL(`${ADMIN_URL}/mfa`);
    }
  });

  test("an aal2 session reaches the pages", async ({ page, context }) => {
    await adminSession(context, "aal2");
    await page.goto(`${ADMIN_URL}/bookings`);
    await expect(page).toHaveURL(`${ADMIN_URL}/bookings`);
    await expect(page.getByRole("heading", { name: "Bookings" })).toBeVisible();
  });

  test("/mfa sends a signed-out visitor to /login and gives a patient a 404", async ({
    page,
    context,
  }) => {
    await page.goto(`${ADMIN_URL}/mfa`);
    await expect(page).toHaveURL(`${ADMIN_URL}/login`);

    const patient = newTestUser();
    await seedMember(patient);
    await signIn(context, ADMIN_URL, patient);
    const response = await page.goto(`${ADMIN_URL}/mfa`);
    expect(response?.status()).toBe(404);
  });
});

test.describe("enrolling an authenticator", () => {
  test("QR code and key, a wrong code is refused, the right one lifts the session to aal2", async ({
    page,
    context,
  }) => {
    const admin = await adminSession(context, "aal1");
    await page.goto(`${ADMIN_URL}/mfa`);
    await page.getByRole("button", { name: "Set up authenticator app" }).click();

    await expect(
      page.getByRole("img", { name: "QR code for your authenticator app" }),
    ).toBeVisible();
    await expect(page.getByText("E2ESECRETE2ESECRET")).toBeVisible();

    await page.getByLabel("6-digit code").fill("000000");
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page.locator("p[role=alert]")).toContainText(WRONG_CODE_MESSAGE);
    await expect(page).toHaveURL(`${ADMIN_URL}/mfa`);

    await page.getByLabel("6-digit code").fill(GOOD_CODE);
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page).toHaveURL(`${ADMIN_URL}/`);
    expect((await factorsOf(admin.id)).map((factor) => factor.status)).toEqual(["verified"]);

    // The session cookies are host-only (no Domain attribute): another subdomain, such as the
    // website, never receives them and never shares a session with the admin app.
    const sessionCookies = (await context.cookies(ADMIN_URL)).filter((cookie) =>
      cookie.name.startsWith("sb-"),
    );
    expect(sessionCookies.length).toBeGreaterThan(0);
    for (const cookie of sessionCookies) expect(cookie.domain, cookie.name).not.toMatch(/^\./);

    // The session now carries aal2: the gate lets it through.
    await page.goto(`${ADMIN_URL}/bookings`);
    await expect(page).toHaveURL(`${ADMIN_URL}/bookings`);
  });

  test("a stale unverified factor is removed before a new enrollment", async ({
    page,
    context,
  }) => {
    const admin = await adminSession(context, "aal1");
    await seedFactor(admin.id, "unverified");
    const [stale] = await factorsOf(admin.id);

    await page.goto(`${ADMIN_URL}/mfa`);
    await page.getByRole("button", { name: "Set up authenticator app" }).click();
    await expect(
      page.getByRole("img", { name: "QR code for your authenticator app" }),
    ).toBeVisible();
    const factors = await factorsOf(admin.id);
    expect(factors).toHaveLength(1);
    expect(factors[0].id).not.toBe(stale.id);
  });

  test("a next that leaves the site is ignored after enrolling", async ({ page, context }) => {
    await adminSession(context, "aal1");
    await page.goto(`${ADMIN_URL}/mfa?next=//evil.example/x`);
    await page.getByRole("button", { name: "Set up authenticator app" }).click();
    await page.getByLabel("6-digit code").fill(GOOD_CODE);
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page).toHaveURL(`${ADMIN_URL}/`);
  });
});

test.describe("entering a code", () => {
  test("with an authenticator already set up only the code is asked, and never enrollment", async ({
    page,
    context,
  }) => {
    const admin = await adminSession(context, "aal1");
    await seedFactor(admin.id, "verified");
    await page.goto(`${ADMIN_URL}/mfa?next=/messages`);

    await expect(page.getByRole("button", { name: "Set up authenticator app" })).toHaveCount(0);
    await page.getByLabel("6-digit code").fill("999999");
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page.locator("p[role=alert]")).toContainText(WRONG_CODE_MESSAGE);

    await page.getByLabel("6-digit code").fill(GOOD_CODE);
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page).toHaveURL(`${ADMIN_URL}/messages`);
  });

  test("an aal2 session visiting /mfa goes straight on", async ({ page, context }) => {
    await adminSession(context, "aal2");
    await page.goto(`${ADMIN_URL}/mfa`);
    await expect(page).toHaveURL(`${ADMIN_URL}/`);
  });
});

async function openBooking(page: Page, context: BrowserContext) {
  const admin = await adminSession(context, "aal2");
  const service = await seedBookableService();
  const startsAt = new Date(`${addDays(clinicToday(), 1)}T12:00:00+05:30`);
  const booking = await seedBookingRow(service, { startsAt });
  await page.goto(`${ADMIN_URL}/bookings/${booking.id}`);
  return { admin, booking };
}

test.describe("booking status actions", () => {
  test("cancelling with a reason records who, why and an audit row", async ({ page, context }) => {
    const { admin, booking } = await openBooking(page, context);
    await page.getByText("Cancel booking…").click();
    await page.getByLabel("Reason (optional)").fill("Practitioner unwell");
    await page.getByRole("button", { name: `Cancel booking: ${booking.reference}` }).press("Enter");
    // The page re-renders as a cancelled booking, with the reason on it.
    await expect(page.getByText("Reason given: Practitioner unwell")).toBeVisible();

    expect(await bookingById(booking.id)).toMatchObject({
      status: "cancelled",
      cancelled_by: admin.id,
      cancel_reason: "Practitioner unwell",
    });
    const audit = await auditRows(booking.id);
    expect(audit.map((row) => [row.actor_id, row.action])).toEqual([
      [admin.id, "booking.cancelled"],
    ]);
  });

  test("a booking someone else already closed returns the conflict error and is not changed", async ({
    page,
    context,
  }) => {
    const { booking } = await openBooking(page, context);
    await setBookingStatus(booking.id, "no_show");

    await page.getByRole("button", { name: "Mark completed" }).click();
    await expect(page.getByRole("status")).toContainText("already updated");
    expect((await bookingById(booking.id)).status).toBe("no_show");
    expect(await auditRows(booking.id)).toHaveLength(0);
  });

  test("a session that lost its aal2 is refused by the action itself", async ({
    page,
    context,
  }) => {
    const { admin, booking } = await openBooking(page, context);
    // The page was rendered at aal2; now the cookie is an aal1 one (a stolen password session).
    await signIn(context, ADMIN_URL, { ...admin, aal: "aal1" });

    await page.getByRole("button", { name: "Mark completed" }).click();
    await expect(page.getByRole("status")).toContainText("authenticator code");
    expect((await bookingById(booking.id)).status).toBe("confirmed");
    expect(await auditRows(booking.id)).toHaveLength(0);
  });
});

test.describe("messages", () => {
  test("mark as handled sets the flag once, with an audit row, and a repeat is a conflict", async ({
    page,
    context,
  }) => {
    const admin = await adminSession(context, "aal2");
    const message = await seedContactMessage();
    await page.goto(`${ADMIN_URL}/messages/${message.id}`);

    // Another tab opened the same message before the first click.
    const second = await context.newPage();
    await second.goto(`${ADMIN_URL}/messages/${message.id}`);

    await page.getByRole("button", { name: "Mark as handled" }).click();
    await expect(page.getByText("Handled", { exact: true })).toBeVisible();
    expect((await contactMessageRow(message.id)).handled).toBe(true);
    expect((await auditRows(message.id)).map((row) => [row.actor_id, row.action])).toEqual([
      [admin.id, "message.handled"],
    ]);

    await second.getByRole("button", { name: "Mark as handled" }).click();
    await expect(second.getByRole("status")).toContainText("already marked");
    expect(await auditRows(message.id)).toHaveLength(1);
  });
});

test("AUTHZ-02 an existing authenticator blocks confirmation of a pending factor", async ({
  page, context,
}) => {
  const admin = await adminSession(context, "aal1");
  await page.goto(`${ADMIN_URL}/mfa`);
  await page.getByRole("button", { name: "Set up authenticator app" }).click();
  await expect(page.getByRole("img", { name: "QR code for your authenticator app" })).toBeVisible();
  const [pending] = await factorsOf(admin.id);
  await seedFactor(admin.id, "verified");
  await page.getByLabel("6-digit code").fill(GOOD_CODE);
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.locator("p[role=alert]")).toBeVisible();
  expect((await factorsOf(admin.id)).find(({ id }) => id === pending.id)?.status).toBe("unverified");
  await page.goto(`${ADMIN_URL}/bookings`);
  await expect(page).toHaveURL(`${ADMIN_URL}/mfa`);
});
