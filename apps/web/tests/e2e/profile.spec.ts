import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext } from "./support/browser";
import { addDays, clinicToday, formatClinicDay } from "@ayurshuddhi/shared/dates";
import {
  profileRow,
  seedBookableService,
  seedBookingRow as seedRow,
  seedMember,
} from "./support/db";
import { newTestUser, signIn, type TestUser } from "./support/session";

// Server: local Supabase Auth mock and a throwaway Postgres (tests/e2e/support). Nothing here
// reaches the real project.

/** A seeded booking with a phone of its own: the booking caps count every booking by phone. */
const seedBookingRow = (...[service, options]: Parameters<typeof seedRow>) =>
  seedRow(service, {
    phone: `+919${String(Math.floor(Math.random() * 1e9)).padStart(9, "0")}`,
    ...options,
  });

async function signInAs(
  context: BrowserContext,
  baseURL: string | undefined,
  options: Parameters<typeof seedMember>[1] = {},
): Promise<TestUser> {
  const user = newTestUser();
  await seedMember(user, options);
  await signIn(context, baseURL!, user);
  return user;
}

/** `time` (HH:MM, IST) on the clinic day `days` from today. */
const at = (days: number, time: string) =>
  new Date(`${addDays(clinicToday(), days)}T${time}:00+05:30`);
const dayLabel = (days: number) => formatClinicDay(addDays(clinicToday(), days));

test.describe("profile bookings", () => {
  test("shows the member's own upcoming and past bookings, and no one else's", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = await signInAs(context, baseURL);
    const other = newTestUser();
    await seedMember(other);
    const first = await seedBookableService();
    const second = await seedBookableService();

    await seedBookingRow(second, { patientId: user.id, startsAt: at(5, "15:00") });
    await seedBookingRow(first, { patientId: user.id, startsAt: at(1, "10:00") });
    // Not upcoming: cancelled, someone else's, and a legacy guest booking (no patient_id) that
    // carries this member's email: guest bookings are no longer linked to accounts.
    await seedBookingRow(first, {
      patientId: user.id,
      startsAt: at(2, "10:00"),
      status: "cancelled",
    });
    await seedBookingRow(first, { patientId: other.id, startsAt: at(3, "10:00") });
    await seedBookingRow(first, { startsAt: at(4, "10:00"), email: user.email });
    // Confirmed but already past: under past visits until the clinic updates it.
    await seedBookingRow(second, { patientId: user.id, startsAt: at(-3, "09:00") });

    await page.goto("/profile");
    const upcoming = page.getByRole("region", { name: "Upcoming consultations" });
    const rows = upcoming.getByRole("listitem");
    await expect(rows).toHaveCount(2);
    // Soonest first.
    await expect(rows.nth(0)).toContainText(first.name);
    await expect(rows.nth(0)).toContainText(`${dayLabel(1)} · 10:00 AM · In clinic`);
    await expect(rows.nth(0)).toContainText("Confirmed");
    await expect(rows.nth(1)).toContainText(second.name);
    await expect(rows.nth(1)).toContainText(`${dayLabel(5)} · 3:00 PM · In clinic`);

    const past = page.getByRole("region", { name: "Past visits" }).getByRole("listitem");
    await expect(past).toHaveCount(1);
    await expect(past.nth(0)).toContainText(`${dayLabel(-3)} · Awaiting update`);
  });

  test("shows the empty states when there are no bookings", async ({ page, context, baseURL }) => {
    await signInAs(context, baseURL);
    await page.goto("/profile");
    await expect(page.getByRole("region", { name: "Upcoming consultations" })).toContainText(
      "You have no upcoming consultations. Book one whenever you're ready.",
    );
    await expect(page.getByRole("region", { name: "Past visits" })).toContainText(
      "Your completed visits will appear here.",
    );
  });

  test("View notes opens that visit's details and the member's own notes, never their contact details", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = await signInAs(context, baseURL);
    const service = await seedBookableService();
    const snapshot = "snapshot-7f3a@example.com";
    const withNotes = await seedBookingRow(service, {
      patientId: user.id,
      startsAt: at(-10, "18:15"),
      status: "completed",
      notes: "Recurring headaches.\nWorse in the evening <b>not bold</b>.",
      email: snapshot,
    });
    await seedBookingRow(service, {
      patientId: user.id,
      startsAt: at(-20, "09:00"),
      status: "no_show",
    });

    await page.goto("/profile");
    const past = page.getByRole("region", { name: "Past visits" });
    const rows = past.getByRole("listitem");
    await expect(rows).toHaveCount(2);
    // Most recent first.
    await expect(rows.nth(0)).toContainText(service.name);
    await expect(rows.nth(0)).toContainText(`${dayLabel(-10)} · Completed`);
    await expect(rows.nth(1)).toContainText(`${dayLabel(-20)} · Missed`);

    await rows
      .nth(0)
      .getByRole("button", { name: /^View notes/ })
      .click();
    const dialog = page.getByRole("dialog", { name: "Visit notes" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(service.name);
    await expect(dialog).toContainText("6:15 PM");
    await expect(dialog).toContainText(withNotes.reference);
    await expect(dialog).toContainText("Recurring headaches.");
    // The text is shown as text, not as markup.
    await expect(dialog).toContainText("<b>not bold</b>");
    await expect(dialog.locator("b")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await rows
      .nth(1)
      .getByRole("button", { name: /^View notes/ })
      .click();
    await expect(page.getByRole("dialog", { name: "Visit notes" })).toContainText(
      "No notes were added to this visit.",
    );

    // The contact details snapshotted at booking never reach the profile page.
    expect(await page.content()).not.toContain(snapshot);
  });
});

test.describe("edit details", () => {
  test("saves a new name and phone, and the page shows them", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = await signInAs(context, baseURL);
    await page.goto("/profile");
    await page.getByRole("button", { name: "Edit Details" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit your details" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Full Name")).toHaveValue("Test Member");
    await expect(dialog.getByLabel("Phone")).toHaveValue("+91 98765 43210");
    await expect(dialog).toContainText(user.email);

    await dialog.getByLabel("Full Name").fill("Asha Verma");
    await dialog.getByLabel("Phone").fill("+91 91234 56789");
    await dialog.getByRole("button", { name: "Save changes" }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Asha Verma");
    const details = page.getByRole("region", { name: "Your details" });
    await expect(details).toContainText("Asha Verma");
    await expect(details).toContainText("+91 91234 56789");
    expect(await profileRow(user.id)).toMatchObject({
      full_name: "Asha Verma",
      // Stored in the one canonical form, shown as "+91 91234 56789".
      phone: "+919123456789",
    });
  });

  test("rejects an invalid name or phone and keeps the old values", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = await signInAs(context, baseURL);
    await page.goto("/profile");
    await page.getByRole("button", { name: "Edit Details" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit your details" });
    await dialog.getByLabel("Full Name").fill("A");
    await dialog.getByLabel("Phone").fill("not a phone");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog.getByText("Please enter your full name")).toBeVisible();
    await expect(
      dialog.getByText("Please enter a valid 10-digit Indian mobile number"),
    ).toBeVisible();
    await expect(dialog).toBeVisible();
    expect(await profileRow(user.id)).toMatchObject({
      full_name: "Test Member",
      phone: "+91 98765 43210",
    });
  });

  test("Cancel and Escape discard unsaved edits", async ({ page, context, baseURL }) => {
    const user = await signInAs(context, baseURL);
    await page.goto("/profile");
    const open = () => page.getByRole("button", { name: "Edit Details" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit your details" });

    await open();
    await dialog.getByLabel("Full Name").fill("Someone Else");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    await open();
    await expect(dialog.getByLabel("Full Name")).toHaveValue("Test Member");

    await dialog.getByLabel("Full Name").fill("Someone Else");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await open();
    await expect(dialog.getByLabel("Full Name")).toHaveValue("Test Member");
    expect((await profileRow(user.id))?.full_name).toBe("Test Member");
  });

  test("a member with withdrawn consent can still correct their details", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = await signInAs(context, baseURL, { consent: "withdrawn" });
    await page.goto("/profile");
    await page.getByRole("button", { name: "Edit Details" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit your details" });
    await dialog.getByLabel("Full Name").fill("Corrected Name");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toBeHidden();
    expect((await profileRow(user.id))?.full_name).toBe("Corrected Name");
  });
});

test.describe("profile accessibility", () => {
  // Reduced motion: the page settles at once, so axe never scans a half-faded element.
  test.use({ reducedMotion: "reduce" });

  test("the profile, the notes dialog and the edit dialog have no WCAG A/AA violations", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = await signInAs(context, baseURL);
    const service = await seedBookableService();
    await seedBookingRow(service, { patientId: user.id, startsAt: at(3, "10:00") });
    await seedBookingRow(service, {
      patientId: user.id,
      startsAt: at(-4, "10:00"),
      status: "completed",
      notes: "Sleep has been poor.",
    });
    // One line per offending element, so a failure says which element and which colours.
    const scan = async () => {
      // The page fades in on arrival (even under reduced motion); scanning mid-fade reads blended colours.
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            // Looping animations never finish; only wait for the ones that do.
            .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime))
            .map((animation) => animation.finished.catch(() => null)),
        ),
      );
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      return violations.flatMap((violation) =>
        violation.nodes.map((node) => {
          const data = node.any[0]?.data as
            { fgColor?: string; bgColor?: string; contrastRatio?: number } | undefined;
          return `${violation.id} ${node.target.join(" ")} ${data?.fgColor ?? ""} on ${data?.bgColor ?? ""} (${data?.contrastRatio ?? "?"})`;
        }),
      );
    };

    await page.goto("/profile");
    await expect(
      page.getByRole("region", { name: "Past visits" }).getByRole("listitem"),
    ).toHaveCount(1);
    expect(await scan(), "profile page").toEqual([]);

    await page.getByRole("button", { name: /^View notes/ }).click();
    await expect(page.getByRole("dialog", { name: "Visit notes" })).toBeVisible();
    expect(await scan(), "notes dialog").toEqual([]);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Edit Details" }).click();
    await expect(page.getByRole("dialog", { name: "Edit your details" })).toBeVisible();
    expect(await scan(), "edit dialog").toEqual([]);
  });
});
