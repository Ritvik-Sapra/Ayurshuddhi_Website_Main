import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";
import { contactSchema } from "@ayurshuddhi/shared/schemas/contact";
import { LIMITS } from "@ayurshuddhi/shared/schemas/limits";
import { newTestUser, signIn } from "./support/session";
import { TURNSTILE_TOKEN } from "./support/turnstile";

// Length limits (counter and server) and the password field (checklist, match check, show/hide).

const contactBody = (overrides: Record<string, unknown> = {}) => ({
  fullName: "Limit Tester",
  email: "limits@example.com",
  phone: "+91 98765 43210",
  subject: "General Inquiry",
  message: "A perfectly reasonable message about Panchakarma.",
  turnstileToken: TURNSTILE_TOKEN,
  ...overrides,
});

test.describe("contact message counter", () => {
  test("counts live, warns at 90%, announces only at 90% and 100%, and blocks input at the limit", async ({
    page,
  }) => {
    await page.goto("/contact");
    const box = page.getByLabel("Message");
    const count = page.locator("#contact-message-count");
    const announcement = page.locator("#contact-message ~ span[role='status']");
    await expect(box).toHaveAttribute("maxlength", String(LIMITS.CONTACT_MESSAGE));
    // The counter reacts only once the page has hydrated: retype until it does.
    await expect(async () => {
      await box.fill("x");
      await expect(count).toHaveText(`1 / ${LIMITS.CONTACT_MESSAGE}`, { timeout: 1000 });
    }).toPass();

    // Each step retypes until the page (still settling under load) shows it.
    const typed = (length: number, check: () => Promise<void>) =>
      expect(async () => {
        // Set the value and fire `input` (what typing does): a plain fill of exactly maxlength
        // characters is sometimes dropped by Chrome's maxlength handling.
        await box.evaluate((element: HTMLTextAreaElement, text) => {
          Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(
            element,
            text,
          );
          element.dispatchEvent(new Event("input", { bubbles: true }));
        }, "a".repeat(length));
        await check();
      }).toPass();

    await typed(100, async () => {
      await expect(count).toHaveText(`100 / ${LIMITS.CONTACT_MESSAGE}`, { timeout: 1000 });
      await expect(count).toHaveAttribute("data-level", "ok");
      await expect(announcement).toHaveText("");
    });
    await typed(900, async () => {
      await expect(count).toContainText("nearly full", { timeout: 1000 });
      await expect(count).toHaveAttribute("data-level", "warn");
      await expect(announcement).toHaveText(/90% of the 1000 character limit/);
      await expect(announcement).toHaveAttribute("aria-live", "polite");
    });
    // The browser stops typing at the maxlength checked above; at the limit the counter says so.
    await typed(LIMITS.CONTACT_MESSAGE, async () => {
      await expect(count).toHaveText(
        `${LIMITS.CONTACT_MESSAGE} / ${LIMITS.CONTACT_MESSAGE} · limit reached`,
        { timeout: 1000 },
      );
      await expect(announcement).toHaveText(/limit reached/i);
    });
  });
});

test.describe("the server enforces the same limits", () => {
  test("contact: each over-limit field is a 400 naming that field", async ({ request }) => {
    const cases: [string, Record<string, unknown>][] = [
      ["message", { message: "a".repeat(LIMITS.CONTACT_MESSAGE + 1) }],
      ["fullName", { fullName: "n".repeat(LIMITS.NAME + 1) }],
      ["email", { email: `${"e".repeat(LIMITS.EMAIL)}@example.com` }],
      ["phone", { phone: `+91${"9".repeat(LIMITS.PHONE)}` }],
    ];
    for (const [field, overrides] of cases) {
      const response = await request.post("/api/contact", { data: contactBody(overrides) });
      expect(response.status(), field).toBe(400);
      expect(Object.keys((await response.json()).fieldErrors), field).toEqual([field]);
    }
  });

  test("contact: exactly at each limit passes the schema", () => {
    const atLimit = contactBody({
      message: "a".repeat(LIMITS.CONTACT_MESSAGE),
      fullName: "n".repeat(LIMITS.NAME),
    });
    expect(contactSchema.safeParse(atLimit).success).toBe(true);
  });

  test("booking: notes over the limit are a 400 naming notes", async ({ request }) => {
    const date = addDays(clinicToday(), 3);
    const response = await request.post("/api/book", {
      data: {
        serviceSlug: "any-service",
        date,
        startsAt: `${date}T05:00:00.000Z`,
        notes: "n".repeat(LIMITS.NOTES + 1),
        consent: true,
        turnstileToken: TURNSTILE_TOKEN,
        idempotencyKey: randomUUID(),
      },
    });
    expect(response.status()).toBe(400);
    expect(Object.keys((await response.json()).fieldErrors)).toEqual(["notes"]);
  });
});

async function fillAccountBasics(page: Page) {
  await page.getByLabel("Full Name").fill("Test Person");
  await page.getByLabel("Phone").fill("+91 98765 43210");
  await page.getByLabel("Email").fill(`limits-${Date.now()}@example.com`);
}

test.describe("password field", () => {
  test("the checklist updates live as the password is typed", async ({ page }) => {
    await page.goto("/signup");
    const password = page.getByLabel("Password", { exact: true });
    const list = page.getByRole("list", { name: "Password requirements" });
    const item = (text: string) => list.getByRole("listitem").filter({ hasText: text });

    await expect(item("At least 10 characters")).toContainText("Not met");
    await password.fill("abc");
    await expect(item("At least one letter")).toContainText("Met:");
    await expect(item("At least one number")).toContainText("Not met");
    await expect(item("At least 10 characters")).toContainText("Not met");

    await password.fill("abcdefghij");
    await expect(item("At least 10 characters")).toContainText("Met:");
    await expect(item("At least one number")).toContainText("Not met");

    await password.fill("abcdefghij1");
    await expect(item("At least one number")).toContainText("Met:");
    await expect(item("No more than 72 characters")).toContainText("Met:");

    await password.fill("a".repeat(70) + "123");
    await expect(item("No more than 72 characters")).toContainText("Not met");
  });

  test("sign-up stays blocked until every rule and the match check pass", async ({ page }) => {
    await page.goto("/signup");
    await fillAccountBasics(page);
    const create = page.getByRole("button", { name: "Create Account" });
    const password = page.getByLabel("Password", { exact: true });
    const confirm = page.getByLabel("Confirm password");
    const match = page.getByRole("listitem").filter({ hasText: "Passwords match" });

    await expect(create).toBeDisabled();
    await password.fill("abcdefghij");
    await confirm.fill("abcdefghij");
    await expect(match).toContainText("Met:"); // they match, but no number yet
    await expect(create).toBeDisabled();

    await password.fill("abcdefghij1");
    await expect(match).toContainText("Not met"); // the confirm field is now stale
    await expect(create).toBeDisabled();

    await confirm.fill("abcdefghij2");
    await expect(match).toContainText("Not met");
    await expect(create).toBeDisabled();

    await confirm.fill("abcdefghij1");
    await expect(match).toContainText("Met:");
    await expect(create).toBeEnabled();
  });

  test("show/hide toggles the field type and keeps the value", async ({ page }) => {
    await page.goto("/signup");
    const password = page.getByLabel("Password", { exact: true });
    const toggle = page.getByRole("button", { name: "Show password" }).first();
    await password.fill("keep-me-1234");

    await expect(password).toHaveAttribute("type", "password");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.click();
    await expect(password).toHaveAttribute("type", "text");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(password).toHaveValue("keep-me-1234");
    await toggle.click();
    await expect(password).toHaveAttribute("type", "password");
    await expect(password).toHaveValue("keep-me-1234");
  });

  test("the reset page has the checklist and the match check too", async ({
    page,
    context,
    baseURL,
  }) => {
    await signIn(context, baseURL!, newTestUser());
    await page.goto("/reset-password");
    await expect(page.getByRole("list", { name: "Password requirements" })).toBeVisible();
    await page.getByLabel("New password", { exact: true }).fill("abcdefghij1");
    await page.getByLabel("Confirm new password").fill("abcdefghij1");
    await expect(page.getByRole("listitem").filter({ hasText: "Passwords match" })).toContainText(
      "Met:",
    );
  });

  test("log-in has no checklist and no password rules", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("list", { name: "Password requirements" })).toHaveCount(0);
  });
});
