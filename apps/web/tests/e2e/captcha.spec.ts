import { expect, test, type Page } from "./support/browser";
import { BOT_CHECK_FAILED_MESSAGE } from "@ayurshuddhi/shared/constants";
import { MOCK_SUPABASE_URL } from "./support/session";
import { CAPTCHA_SERVER_URL, TURNSTILE_TOKEN } from "./support/turnstile";

// Supabase Auth's CAPTCHA protection: the five forms that call Supabase send the Turnstile token as
// captchaToken, so the requests keep working the day the protection is switched on in the dashboard.
// The mock records the token each request carried (support/mock-supabase.mjs) and, like Supabase with
// the protection on, refuses addresses starting "captcha-bad".

const unique = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

/** The captcha token the mock saw on this kind of auth request for this address (null: none seen). */
async function captchaToken(endpoint: string, email: string): Promise<string | null> {
  const response = await fetch(
    `${MOCK_SUPABASE_URL}/__captcha-token?endpoint=${endpoint}&email=${encodeURIComponent(email)}`,
  );
  return (await response.json()).token;
}

const BOT_ALERT = (page: Page) =>
  page.getByRole("alert").filter({ hasText: BOT_CHECK_FAILED_MESSAGE }).first();

type Form = {
  name: string;
  /** What the mock calls the request: signup, password, recover or resend. */
  endpoint: string;
  path: string;
  /** Start of the address; "login-ok" is the only one the mock signs in. */
  prefix: string;
  /** Fills the form and submits it. */
  submit: (page: Page, email: string) => Promise<void>;
};

const signUp: Form = {
  name: "sign-up",
  endpoint: "signup",
  path: "/signup",
  prefix: "captcha",
  submit: async (page, email) => {
    await page.getByLabel("Full Name").fill("Test Person");
    await page.getByLabel("Phone").fill("+91 98765 43210");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill("a-strong-password1");
    await page.getByLabel("Confirm password").fill("a-strong-password1");
    await page.getByRole("button", { name: "Create Account" }).click();
  },
};
const forgot: Form = {
  name: "forgot password",
  endpoint: "recover",
  path: "/forgot-password",
  prefix: "captcha",
  submit: async (page, email) => {
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send reset link" }).click();
  },
};
const resend: Form = {
  name: "resend confirmation",
  endpoint: "resend",
  path: "/login?error=confirmation_failed",
  prefix: "captcha",
  submit: async (page, email) => {
    await page.locator("#resend-email").fill(email);
    await page.getByRole("button", { name: "Resend confirmation email" }).click();
  },
};
const logIn: Form = {
  name: "log-in",
  endpoint: "password",
  path: "/login",
  prefix: "login-ok",
  submit: async (page, email) => {
    await page.locator("#signin-email").fill(email);
    await page.locator("#signin-password").fill("a-strong-password1");
    await page.getByRole("button", { name: "Log In" }).click();
  },
};
const forms = [signUp, forgot, resend, logIn];
/** The three that call a Server Action, which also checks the token itself unless Supabase does. */
const serverActionForms = [signUp, forgot, resend];

// The limiter keys on the client IP (x-real-ip) and keeps its counters in the shared test database
// for the whole run: give every test its own address so these forms do not use up one another's.
test.beforeEach(async ({ page }) => {
  const octet = () => Math.floor(Math.random() * 255);
  await page.setExtraHTTPHeaders({ "x-real-ip": `10.11.${octet()}.${octet()}` });
});

test.describe("the token reaches Supabase as captchaToken", () => {
  for (const form of forms) {
    test(`${form.name}`, async ({ page }) => {
      const email = unique(form.prefix);
      await page.goto(form.path);
      await form.submit(page, email);
      await expect.poll(() => captchaToken(form.endpoint, email)).toBe(TURNSTILE_TOKEN);
    });
  }
});

test.describe("a request Supabase refuses for its CAPTCHA check", () => {
  for (const form of forms) {
    test(`${form.name} shows the bot-check message`, async ({ page }) => {
      await page.goto(form.path);
      await form.submit(page, unique("captcha-bad"));
      await expect(BOT_ALERT(page)).toBeVisible();
    });
  }

  test("log-in gets a fresh token for the retry, since a token works once", async ({ page }) => {
    await page.goto("/login");
    const token = page.locator("main input[name='turnstileToken']");
    await expect(token).toHaveValue(TURNSTILE_TOKEN);
    // Record every value the field takes from here on.
    await token.evaluate((input: HTMLInputElement) => {
      const seen: string[] = [];
      Object.assign(window, { __tokenValues: seen });
      setInterval(() => {
        if (seen.at(-1) !== input.value) seen.push(input.value);
      }, 10);
    });

    await logIn.submit(page, unique("captcha-bad"));
    await expect(BOT_ALERT(page)).toBeVisible();
    // Cleared by the reset, then filled again by the new check.
    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { __tokenValues: string[] }).__tokenValues),
      )
      .toEqual([TURNSTILE_TOKEN, "", TURNSTILE_TOKEN]);
    await expect(page.getByRole("button", { name: "Log In" })).toBeEnabled();
  });
});

test.describe("log-in waits for the check", () => {
  test("the button is disabled while the widget has not passed", async ({ page }) => {
    // Cloudflare's script never loads, so the widget never produces a token.
    await page.route("**/challenges.cloudflare.com/**", (route) => route.abort());
    await page.goto("/login");
    await expect(page.locator("form:has(#signin-email) button[type='submit']")).toBeDisabled();
  });
});

test.describe("Supabase's CAPTCHA protection on (SUPABASE_CAPTCHA=1)", () => {
  // The same build with Cloudflare's always-fail secret: a check made on this server would refuse
  // every request, so the request reaching Supabase with its token shows the token was left alone.
  test.use({ baseURL: CAPTCHA_SERVER_URL });

  for (const form of serverActionForms) {
    test(`${form.name}: this server leaves the token for Supabase`, async ({ page }) => {
      const email = unique(form.prefix);
      await page.goto(form.path);
      await form.submit(page, email);
      await expect.poll(() => captchaToken(form.endpoint, email)).toBe(TURNSTILE_TOKEN);
      await expect(BOT_ALERT(page)).toHaveCount(0);
    });
  }
});
