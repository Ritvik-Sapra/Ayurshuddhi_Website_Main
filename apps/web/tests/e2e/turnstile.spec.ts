import { expect, test, type Page } from "./support/browser";
import { randomUUID } from "node:crypto";
import { BOT_CHECK_FAILED_MESSAGE } from "@ayurshuddhi/shared/constants";
import { clinicToday } from "@ayurshuddhi/shared/dates";
import { MOCK_SUPABASE_URL } from "./support/session";
import { FAIL_SERVER_URL, TURNSTILE_TOKEN } from "./support/turnstile";

// The bot check on the six forms that send email or write to the database: booking, contact,
// sign-up, log-in, forgot password and resend confirmation. The app server runs with Cloudflare's test
// keys (playwright.config.ts): the widget always passes and the secret accepts any token. A second
// server, the same build with Cloudflare's always-fail secret, proves a failed check is refused.

const date = clinicToday();
const booking = () => ({
  serviceSlug: "ayurveda",
  date,
  startsAt: `${date}T05:00:00Z`,
  consent: true,
  idempotencyKey: randomUUID(),
  turnstileToken: TURNSTILE_TOKEN,
});
const contact = () => ({
  fullName: "Test Person",
  email: "test@example.com",
  phone: "",
  subject: "General Inquiry",
  message: "Hello, I would like to know more about Panchakarma.",
  website: "",
  turnstileToken: TURNSTILE_TOKEN,
});
const endpoints = [
  ["/api/book", booking],
  ["/api/contact", contact],
] as const;

const BOT_ALERT = (page: Page) =>
  page.getByRole("alert").filter({ hasText: BOT_CHECK_FAILED_MESSAGE }).first();

/** The forms that call a Server Action: [name, page, how to fill and submit it]. */
const forms = [
  [
    "sign-up",
    "/signup",
    async (page: Page, email: string) => {
      await page.getByLabel("Full Name").fill("Test Person");
      await page.getByLabel("Phone").fill("+91 98765 43210");
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password", { exact: true }).fill("a-strong-password1");
      await page.getByLabel("Confirm password").fill("a-strong-password1");
      await page.getByRole("button", { name: "Create Account" }).click();
    },
  ],
  [
    "forgot password",
    "/forgot-password",
    async (page: Page, email: string) => {
      await page.getByLabel("Email").fill(email);
      await page.getByRole("button", { name: "Send reset link" }).click();
    },
  ],
  [
    "resend confirmation",
    "/login?error=confirmation_failed",
    async (page: Page, email: string) => {
      await page.getByLabel("Email").first().fill(email);
      await page.getByRole("button", { name: "Resend confirmation email" }).click();
    },
  ],
  [
    "log-in",
    "/login",
    async (page: Page, email: string) => {
      await page.locator("#signin-email").fill(email);
      await page.locator("#signin-password").fill("any-password-1");
      await page.getByRole("button", { name: "Log In" }).click();
    },
  ],
] as const;

test.describe("no token", () => {
  for (const [path, payload] of endpoints) {
    test(`POST ${path} without a token is a 400`, async ({ request }) => {
      for (const turnstileToken of [undefined, ""]) {
        const response = await request.post(path, { data: { ...payload(), turnstileToken } });
        expect(response.status()).toBe(400);
        expect(await response.json()).toMatchObject({
          ok: false,
          code: "turnstile_failed",
          message: BOT_CHECK_FAILED_MESSAGE,
        });
      }
    });
  }

  for (const [name, path, fill] of forms) {
    test(`the ${name} action refuses a request with no token`, async ({ page }) => {
      // Strip the token from the Server Action request after the browser has sent it.
      await page.route("**/*", async (route) => {
        const request = route.request();
        if (request.method() === "POST" && request.headers()["next-action"]) {
          const body = request.postData() ?? "";
          expect(body).toContain(`"turnstileToken":"${TURNSTILE_TOKEN}"`);
          return route.continue({
            postData: body.replace(`"turnstileToken":"${TURNSTILE_TOKEN}"`, '"turnstileToken":""'),
          });
        }
        return route.fallback();
      });
      await page.goto(path);
      await fill(page, `no-token-${Date.now()}@example.com`);
      await expect(BOT_ALERT(page)).toBeVisible();
    });
  }
});

test.describe("the submit button waits for the check", () => {
  for (const [name, path] of forms) {
    test(`${name}: disabled while the widget has not passed`, async ({ page }) => {
      // Cloudflare's script never loads, so the widget never produces a token.
      await page.route("**/challenges.cloudflare.com/**", (route) => route.abort());
      await page.goto(path);
      // Every form that holds a widget (the log-in page has two: the log-in form and, after a
      // failed confirmation, the resend form).
      const submits = page.locator("form:has(input[name='turnstileToken']) button[type='submit']");
      await expect(submits.first()).toBeDisabled();
      for (const submit of await submits.all()) await expect(submit).toBeDisabled();
    });
  }
});

test.describe("a failed check (Cloudflare's always-fail secret)", () => {
  test.use({ baseURL: FAIL_SERVER_URL });

  for (const [path, payload] of endpoints) {
    test(`POST ${path} is a 400`, async ({ request }) => {
      const response = await request.post(path, { data: payload() });
      expect(response.status()).toBe(400);
      expect(await response.json()).toMatchObject({
        ok: false,
        code: "turnstile_failed",
        message: BOT_CHECK_FAILED_MESSAGE,
      });
    });
  }

  test("the check comes before the login check on /api/contact", async ({ request }) => {
    // Signed out, a passing check gets 401 (see auth.spec.ts); a failing one never gets that far.
    const response = await request.post("/api/contact", { data: contact() });
    expect(response.status()).toBe(400);
  });

  for (const [name, path, fill] of forms) {
    test(`the ${name} form shows the failure`, async ({ page }) => {
      await page.goto(path);
      await fill(page, `fail-${Date.now()}@example.com`);
      await expect(BOT_ALERT(page)).toBeVisible();
    });
  }

  test("a failed sign-up never reaches Supabase", async ({ page }) => {
    const email = `blocked-${Date.now()}@example.com`;
    await page.goto("/signup");
    await forms[0][2](page, email);
    await expect(BOT_ALERT(page)).toBeVisible();
    const seen = await fetch(
      `${MOCK_SUPABASE_URL}/__signup-seen?email=${encodeURIComponent(email)}`,
    );
    expect((await seen.json()).seen).toBe(false);
  });

  test("the widget is reset after a submit, since a token works once", async ({ page }) => {
    await page.goto("/forgot-password");
    const token = page.locator("main input[name='turnstileToken']").last();
    await expect(token).toHaveValue(TURNSTILE_TOKEN);
    // Record every value the field takes from here on.
    await token.evaluate((input: HTMLInputElement) => {
      const seen: string[] = [];
      Object.assign(window, { __tokenValues: seen });
      setInterval(() => {
        if (seen.at(-1) !== input.value) seen.push(input.value);
      }, 10);
    });

    await forms[1][2](page, `reset-${Date.now()}@example.com`);
    await expect(BOT_ALERT(page)).toBeVisible();
    // Cleared by the reset, then filled again by the new check.
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { __tokenValues: string[] }).__tokenValues),
      )
      .toEqual([TURNSTILE_TOKEN, "", TURNSTILE_TOKEN]);
  });
});
