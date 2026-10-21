import { expect, test, type BrowserContext } from "@playwright/test";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";
import {
  auditRows,
  bookingRows,
  seedBookableService,
  seedBookingRow,
  seedMember,
  setRole,
} from "./support/db";
import { newTestUser, signIn, type TestUser } from "./support/session";

// /admin against the throwaway local Postgres and the Supabase Auth mock (tests/e2e/support).

async function signInAs(
  context: BrowserContext,
  baseURL: string | undefined,
  role: "patient" | "admin",
): Promise<TestUser> {
  const user = newTestUser();
  await seedMember(user);
  await setRole(user.id, role);
  await signIn(context, baseURL!, user);
  return user;
}

const tomorrow = () => addDays(clinicToday(), 1);
const tomorrowAt = (time: string) => new Date(`${tomorrow()}T${time}:00+05:30`);

test.describe("/admin access", () => {
  test("is a 404 for visitors who are signed out", async ({ page }) => {
    const response = await page.goto("/admin");
    expect(response?.status()).toBe(404);
  });

  test("is a 404 for a signed-in patient", async ({ page, context, baseURL }) => {
    await signInAs(context, baseURL, "patient");
    const response = await page.goto("/admin");
    expect(response?.status()).toBe(404);
  });

  test("is not indexed", async ({ page, context, baseURL }) => {
    await signInAs(context, baseURL, "admin");
    await page.goto("/admin");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });
});

test.describe("/admin bookings", () => {
  test("lists the day's bookings in IST with contact details, and marks one completed", async ({
    page,
    context,
    baseURL,
  }) => {
    const admin = await signInAs(context, baseURL, "admin");
    const service = await seedBookableService();
    const booking = await seedBookingRow(service, {
      startsAt: tomorrowAt("10:30"),
      name: "Admin View Guest",
      phone: "+919811122233",
      email: "admin-view@example.com",
      notes: "Needs a ground-floor room.",
    });

    await page.goto(`/admin?date=${tomorrow()}`);
    const row = page.getByRole("row").filter({ hasText: booking.reference });
    await expect(row).toContainText("10:30 am");
    await expect(row).toContainText(service.name);
    await expect(row).toContainText("Admin View Guest");
    await expect(row.getByRole("link", { name: "+919811122233" })).toHaveAttribute(
      "href",
      "tel:+919811122233",
    );
    await expect(row).toContainText("admin-view@example.com");
    await expect(row).toContainText("Needs a ground-floor room.");
    await expect(row).toContainText("Confirmed");

    await row.getByRole("button", { name: `Completed: ${booking.reference}` }).click();
    await expect(row).toContainText("Completed");
    await expect(row.getByRole("button", { name: /^Completed:/ })).toHaveCount(0);
    expect((await bookingRows(service.serviceId))[0].status).toBe("completed");
    expect(await auditRows(booking.id)).toEqual([
      {
        actor_id: admin.id,
        action: "booking.completed",
        entity: "bookings",
        metadata: { from: "confirmed", to: "completed" },
      },
    ]);
  });

  test("cancelling records who, when and why", async ({ page, context, baseURL }) => {
    const admin = await signInAs(context, baseURL, "admin");
    const service = await seedBookableService();
    const booking = await seedBookingRow(service, { startsAt: tomorrowAt("12:00") });

    await page.goto(`/admin?date=${tomorrow()}`);
    const row = page.getByRole("row").filter({ hasText: booking.reference });
    await row.getByText("Cancel…").click();
    await row.getByLabel("Reason (optional)").fill("Practitioner unwell");
    await row.getByRole("button", { name: `Cancel booking: ${booking.reference}` }).click();
    await expect(row).toContainText("Cancelled");

    const [stored] = await bookingRows(service.serviceId);
    expect(stored).toMatchObject({
      status: "cancelled",
      cancelled_by: admin.id,
      cancel_reason: "Practitioner unwell",
    });
    expect(stored.cancelled_at).not.toBeNull();
    expect((await auditRows(booking.id)).map((entry) => entry.action)).toEqual([
      "booking.cancelled",
    ]);
  });

  test("a booking another admin already closed is not changed again", async ({
    page,
    context,
    baseURL,
  }) => {
    await signInAs(context, baseURL, "admin");
    const service = await seedBookableService();
    const booking = await seedBookingRow(service, { startsAt: tomorrowAt("14:00") });
    await page.goto(`/admin?date=${tomorrow()}`);
    const row = page.getByRole("row").filter({ hasText: booking.reference });

    // Two admins, one page each: the second click lands after the first has applied.
    const second = await context.newPage();
    await second.goto(`/admin?date=${tomorrow()}`);
    await second
      .getByRole("row")
      .filter({ hasText: booking.reference })
      .getByRole("button", { name: `No-show: ${booking.reference}` })
      .click();
    await expect(second.getByRole("row").filter({ hasText: booking.reference })).toContainText(
      "No-show",
    );

    await row.getByRole("button", { name: `Completed: ${booking.reference}` }).click();
    await expect(row).toContainText("This booking was already updated.");
    expect((await bookingRows(service.serviceId))[0].status).toBe("no_show");
    expect((await auditRows(booking.id)).map((entry) => entry.action)).toEqual(["booking.no_show"]);
  });
});
