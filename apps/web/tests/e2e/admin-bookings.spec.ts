import { expect, test, type BrowserContext } from "./support/browser";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";
import {
  auditRows,
  bookingById,
  seedBookableService,
  seedBookingRow,
  seedMember,
  setRole,
} from "./support/db";
import { newTestUser, signIn } from "./support/session";
import { ADMIN_URL } from "./support/turnstile";

// What the old /admin page on the website covered, now on the admin app (apps/admin on :3200):
// bookings listed with contact details and IST times, member and legacy (no account) bookings side
// by side, completing a booking with its audit row, and two admins clicking at once.

const tomorrow = () => addDays(clinicToday(), 1);
const tomorrowAt = (time: string) => new Date(`${tomorrow()}T${time}:00+05:30`);

async function adminAal2(context: BrowserContext) {
  const admin = { ...newTestUser(), aal: "aal2" as const };
  await seedMember(admin);
  await setRole(admin.id, "admin");
  await signIn(context, ADMIN_URL, admin);
  return admin;
}

const listUrl = (reference: string) => `${ADMIN_URL}/bookings?when=all&q=${reference}`;

test.describe("bookings", () => {
  test("a booking is listed with its contact details, and its page shows the visit in IST", async ({
    page,
    context,
  }) => {
    await adminAal2(context);
    const service = await seedBookableService();
    // A legacy booking from before booking became members-only: no patient_id, contact details
    // only on the row. Seeded straight into the database; the product no longer creates these.
    const booking = await seedBookingRow(service, {
      startsAt: tomorrowAt("10:30"),
      name: "Admin View Guest",
      phone: "+919811122233",
      email: "admin-view@example.com",
      notes: "Needs a ground-floor room.",
    });

    await page.goto(listUrl(booking.reference));
    const row = page.getByRole("row").filter({ hasText: booking.reference });
    await expect(row).toContainText(service.name);
    await expect(row).toContainText("Admin View Guest");
    await expect(row).toContainText("+919811122233");
    await expect(row).toContainText("admin-view@example.com");
    await expect(row.getByRole("link", { name: "Call" })).toHaveAttribute(
      "href",
      "tel:+919811122233",
    );

    await page.goto(`${ADMIN_URL}/bookings/${booking.id}`);
    await expect(page.getByText("10:30 AM")).toBeVisible();
    await expect(page.getByText("Needs a ground-floor room.")).toBeVisible();
    await expect(page.getByText("A guest (no account)")).toBeVisible();
  });

  test("a member's booking and a legacy one (no patient_id) show side by side", async ({
    page,
    context,
  }) => {
    await adminAal2(context);
    const service = await seedBookableService();
    const member = newTestUser();
    await seedMember(member);
    const memberBooking = await seedBookingRow(service, {
      startsAt: tomorrowAt("09:00"),
      patientId: member.id,
      name: "Member Patient",
      phone: "+919822233344",
      email: member.email,
    });
    const legacyBooking = await seedBookingRow(service, {
      startsAt: tomorrowAt("16:00"),
      name: "Legacy Patient",
      phone: "+919833344455",
      email: "legacy-patient@example.com",
    });

    await page.goto(listUrl(memberBooking.reference));
    const memberRow = page.getByRole("row").filter({ hasText: memberBooking.reference });
    await expect(memberRow).toContainText("Member Patient");
    await expect(memberRow).toContainText("+919822233344");
    await expect(memberRow).toContainText(member.email);

    await page.goto(listUrl(legacyBooking.reference));
    const legacyRow = page.getByRole("row").filter({ hasText: legacyBooking.reference });
    await expect(legacyRow).toContainText("Legacy Patient");
    await expect(legacyRow).toContainText("+919833344455");
    await expect(legacyRow).toContainText("legacy-patient@example.com");
  });

  test("completing a booking records who and what changed", async ({ page, context }) => {
    const admin = await adminAal2(context);
    const service = await seedBookableService();
    const booking = await seedBookingRow(service, { startsAt: tomorrowAt("12:00") });

    await page.goto(`${ADMIN_URL}/bookings/${booking.id}`);
    await page.getByRole("button", { name: "Mark completed" }).click();
    // The page re-renders as a completed booking: the buttons are gone.
    await expect(page.getByRole("button", { name: "Mark completed" })).toHaveCount(0);

    expect((await bookingById(booking.id)).status).toBe("completed");
    expect(await auditRows(booking.id)).toEqual([
      {
        actor_id: admin.id,
        action: "booking.completed",
        entity: "bookings",
        metadata: { from: "confirmed", to: "completed" },
      },
    ]);
  });

  test("two admins at once: the second click is a conflict and changes nothing", async ({
    page,
    context,
  }) => {
    await adminAal2(context);
    const service = await seedBookableService();
    const booking = await seedBookingRow(service, { startsAt: tomorrowAt("14:00") });
    await page.goto(`${ADMIN_URL}/bookings/${booking.id}`);

    const second = await context.newPage();
    await second.goto(`${ADMIN_URL}/bookings/${booking.id}`);
    await second.getByRole("button", { name: "Mark no-show" }).click();
    await expect(second.getByRole("button", { name: "Mark no-show" })).toHaveCount(0);

    await page.getByRole("button", { name: "Mark completed" }).click();
    await expect(page.getByRole("status")).toContainText("already updated");
    expect((await bookingById(booking.id)).status).toBe("no_show");
    expect((await auditRows(booking.id)).map((entry) => entry.action)).toEqual(["booking.no_show"]);
  });
});
