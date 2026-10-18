import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext } from "@playwright/test";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";
import { formatBookingDay } from "../../src/frontend/lib/profileBookings";
import { profileRow, seedBooking, seedMember } from "./support/db";
import { newTestUser, signIn, type TestUser } from "./support/session";

// Server: local Supabase Auth mock and a throwaway Postgres (tests/e2e/support). Nothing here
// reaches the real project.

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

const today = () => clinicToday();
const inDays = (days: number) => addDays(today(), days);

test.describe("profile bookings", () => {
  test("shows the member's own upcoming and past consultations, and no one else's", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = await signInAs(context, baseURL);
    const other = newTestUser();
    await seedMember(other);

    await seedBooking(user.id, {
      serviceSlug: "panchakarma",
      preferredDate: inDays(5),
      timeWindow: "afternoon",
      consultationType: "online_video",
      status: "confirmed",
    });
    await seedBooking(user.id, {
      serviceSlug: "ayurveda",
      preferredDate: today(),
      timeWindow: "any",
      status: "new",
    });
    // Not shown: cancelled, a request whose date has passed, and another member's request.
    await seedBooking(user.id, { preferredDate: inDays(2), status: "cancelled" });
    await seedBooking(user.id, {
      serviceSlug: "agni-karma",
      preferredDate: inDays(-3),
      status: "new",
    });
    await seedBooking(other.id, {
      serviceSlug: "naturopathy",
      preferredDate: inDays(4),
      status: "confirmed",
    });

    await page.goto("/profile");
    const upcoming = page.getByRole("region", { name: "Upcoming consultations" });
    const rows = upcoming.getByRole("listitem");
    await expect(rows).toHaveCount(2);
    // Soonest first: today's pending Ayurveda request, then the confirmed Panchakarma one.
    await expect(rows.nth(0)).toContainText("Ayurveda");
    await expect(rows.nth(0)).toContainText(formatBookingDay(today()));
    await expect(rows.nth(0)).toContainText("Any time · In clinic");
    await expect(rows.nth(0)).toContainText("Pending");
    await expect(rows.nth(1)).toContainText("Panchakarma");
    await expect(rows.nth(1)).toContainText(`${formatBookingDay(inDays(5))} · Afternoon · Online`);
    await expect(rows.nth(1)).toContainText("Confirmed");
    await expect(page.getByText("Naturopathy")).toHaveCount(0);
    await expect(page.getByText("Agni Karma")).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Past visits" })).toContainText(
      "Your completed visits will appear here.",
    );
  });

  test("shows the empty states when there are no bookings", async ({ page, context, baseURL }) => {
    await signInAs(context, baseURL);
    await page.goto("/profile");
    await expect(page.getByRole("region", { name: "Upcoming consultations" })).toContainText(
      "You have no upcoming consultations. Request one whenever you're ready.",
    );
    await expect(page.getByRole("region", { name: "Past visits" })).toContainText(
      "Your completed visits will appear here.",
    );
  });

  test("View notes opens that visit's details and the member's own notes, never the clinic's", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = await signInAs(context, baseURL);
    const secret = "INTERNAL-CLINIC-ONLY-7f3a";
    const withNotes = await seedBooking(user.id, {
      serviceSlug: "pulse-diagnosis",
      preferredDate: inDays(-10),
      timeWindow: "evening",
      status: "completed",
      notes: "Recurring headaches.\nWorse in the evening <b>not bold</b>.",
      clinicNotes: secret,
    });
    await seedBooking(user.id, {
      serviceSlug: "yoga-pranayama-meditation",
      preferredDate: inDays(-20),
      status: "completed",
    });

    await page.goto("/profile");
    const past = page.getByRole("region", { name: "Past visits" });
    const rows = past.getByRole("listitem");
    await expect(rows).toHaveCount(2);
    // Most recent first.
    await expect(rows.nth(0)).toContainText("Pulse Diagnosis");
    await expect(rows.nth(0)).toContainText(`${formatBookingDay(inDays(-10))} · Completed`);

    await rows
      .nth(0)
      .getByRole("button", { name: /^View notes/ })
      .click();
    const dialog = page.getByRole("dialog", { name: "Visit notes" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Pulse Diagnosis");
    await expect(dialog).toContainText("Evening");
    await expect(dialog).toContainText(withNotes);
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

    // The clinic's internal notes never reach the browser.
    expect(await page.content()).not.toContain(secret);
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
      phone: "+91 91234 56789",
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
    await expect(dialog.getByText("Please enter a valid phone number")).toBeVisible();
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
    await seedBooking(user.id, { preferredDate: inDays(3), status: "confirmed" });
    await seedBooking(user.id, {
      preferredDate: inDays(-4),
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
