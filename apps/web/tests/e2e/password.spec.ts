import { confirmEmailLink, openFixtureRecovery } from "./support/confirm";
import { expect, test, type BrowserContext, type Page } from "./support/browser";
import { randomUUID } from "node:crypto";
import { passwordSchema, resetPasswordSchema } from "@ayurshuddhi/shared/schemas/password";
import { signUpSchema } from "@ayurshuddhi/shared/schemas/signup";
import { emailsTo } from "./support/emails";
import { MOCK_SUPABASE_URL } from "./support/session";
import { TURNSTILE_TOKEN } from "./support/turnstile";

// Passwords are only ever handled by Supabase Auth (here: the local mock in support/). The value
// below is a fake test password, not a credential for anything. The mock accepts it only for
// addresses starting "login-ok".
const PASSWORD = "a-strong-password1";

/** A valid password of exactly `length` characters: letters, then a number. */
const ofLength = (length: number) => `${"a".repeat(length - 1)}1`;

test.describe("password rule (shared by the forms and the server actions)", () => {
  test("is 10 to 72 characters", () => {
    expect(passwordSchema.safeParse(ofLength(9)).success).toBe(false);
    expect(passwordSchema.safeParse(ofLength(10)).success).toBe(true);
    expect(passwordSchema.safeParse(ofLength(72)).success).toBe(true);
    const tooLong = passwordSchema.safeParse(ofLength(73));
    expect(tooLong.success).toBe(false);
    // One clear message, not two.
    expect(tooLong.error?.issues.map((issue) => issue.message)).toEqual([
      "Password must be 72 characters or fewer",
    ]);
  });

  test("needs a letter and a number; symbols are optional", () => {
    expect(passwordSchema.safeParse("a".repeat(12)).success).toBe(false);
    expect(passwordSchema.safeParse("1".repeat(12)).success).toBe(false);
    expect(passwordSchema.safeParse("abcdefghij1").success).toBe(true);
    expect(passwordSchema.safeParse("abcdefghij1!").success).toBe(true);
    expect(passwordSchema.safeParse("!!!!!!!!!!a1").success).toBe(true);
    const missing = passwordSchema.safeParse("a".repeat(12));
    expect(missing.error?.issues.map((issue) => issue.message)).toEqual([
      "Password must include a number",
    ]);
  });

  test("is at most 72 bytes, because bcrypt ignores the rest", () => {
    // Devanagari letters are 3 bytes each, emoji 4.
    expect(passwordSchema.safeParse(`${"आ".repeat(23)}1`).success).toBe(true); // 72 bytes
    const hindi = passwordSchema.safeParse(`${"आ".repeat(24)}1`); // 75 bytes, only 25 characters
    expect(hindi.success).toBe(false);
    expect(hindi.error?.issues[0]?.message).toContain("72 bytes");
    expect(passwordSchema.safeParse(`${"😀".repeat(17)}a1`).success).toBe(true); // 70 bytes
    expect(passwordSchema.safeParse(`${"😀".repeat(19)}a1`).success).toBe(false); // 78 bytes
  });

  test("is never trimmed", () => {
    expect(passwordSchema.parse("  spaced out 1  ")).toBe("  spaced out 1  ");
    expect(passwordSchema.safeParse(` ${ofLength(8)} `).success).toBe(true); // 10 characters
    expect(passwordSchema.safeParse(` ${ofLength(7)} `).success).toBe(false); // 9 characters
  });

  test("is the rule behind both sign-up and password reset", () => {
    const account = {
      fullName: "Test Person",
      phone: "+91 98765 43210",
      email: "a@example.com",
      turnstileToken: TURNSTILE_TOKEN,
    };
    expect(signUpSchema.safeParse({ ...account, password: ofLength(9) }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...account, password: `${"आ".repeat(24)}1` }).success).toBe(
      false,
    );
    expect(signUpSchema.safeParse({ ...account, password: "a".repeat(12) }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...account, password: PASSWORD }).success).toBe(true);
    const reset = (password: string) =>
      resetPasswordSchema.safeParse({ password, confirmPassword: password }).success;
    expect(reset(ofLength(9))).toBe(false);
    expect(reset(`${"आ".repeat(24)}1`)).toBe(false);
    expect(reset("a".repeat(12))).toBe(false);
    expect(reset(PASSWORD)).toBe(true);
  });
});

test.describe("password inputs", () => {
  test("sign-in asks for current-password, sign-up for new-password", async ({ page }) => {
    await page.goto("/login");
    const login = page.getByLabel("Password", { exact: true });
    await expect(login).toHaveAttribute("type", "password");
    await expect(login).toHaveAttribute("autocomplete", "current-password");
    await expect(page.getByRole("link", { name: "Forgot password?" })).toBeVisible();

    await page.goto("/signup");
    const signup = page.getByLabel("Password", { exact: true });
    await expect(signup).toHaveAttribute("type", "password");
    await expect(signup).toHaveAttribute("autocomplete", "new-password");
  });

  test("the reset page asks for new-password twice", async ({ page }) => {
    await openFixtureRecovery(page);
    for (const name of ["New password", "Confirm new password"]) {
      const input = page.getByLabel(name, { exact: true });
      await expect(input).toHaveAttribute("type", "password");
      await expect(input).toHaveAttribute("autocomplete", "new-password");
    }
  });
});

test.describe("sign-in errors", () => {
  async function logIn(page: Page, email: string, password: string) {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Log In" }).click();
  }

  test("every credential failure shows the same message", async ({ page }) => {
    // A wrong password for an address that exists in the mock, and an address that does not.
    for (const [email, password] of [
      ["login-ok@example.com", "not-the-right-password"],
      ["nobody@example.com", PASSWORD],
    ]) {
      await logIn(page, email, password);
      const alert = page.getByRole("alert").filter({ hasText: "Invalid email or password." });
      await expect(alert.first()).toBeVisible();
      // Says nothing about which part was wrong, and does not repeat what was typed.
      await expect(alert.first()).not.toContainText(email);
      await expect(alert.first()).not.toContainText(password);
      await expect(page).toHaveURL(/\/login$/);
    }
  });

  test("the right password signs in", async ({ page }) => {
    await logIn(page, "login-ok@example.com", PASSWORD);
    await expect(page).not.toHaveURL(/\/login$/);
  });
});

/** The password must be in none of these places. */
async function expectNoPasswordAnywhere(page: Page, context: BrowserContext) {
  const encoded = encodeURIComponent(PASSWORD);
  const everywhere = [
    ["page URL", page.url()],
    ["cookies", JSON.stringify(await context.cookies())],
    [
      "browser storage",
      await page.evaluate(() =>
        JSON.stringify({ l: { ...localStorage }, s: { ...sessionStorage } }),
      ),
    ],
    ["page text", await page.evaluate(() => document.body.innerText)],
    [
      "request URLs",
      JSON.stringify((await (await fetch(`${MOCK_SUPABASE_URL}/__urls-seen`)).json()).urls),
    ],
  ] as const;
  for (const [where, value] of everywhere) {
    expect(value, where).not.toContain(PASSWORD);
    expect(value, where).not.toContain(encoded);
  }
}

test.describe("the password goes nowhere but Supabase", () => {
  // Sign-ups are limited to 5 an hour per IP: give each test its own.
  test.beforeEach(async ({ page }) => {
    await page.setExtraHTTPHeaders({
      "x-real-ip": `10.5.${Math.floor(Math.random() * 255)}.1`,
    });
  });

  test("after a failed and a successful sign-in", async ({ page, context }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("login-ok@example.com");
    await page.getByLabel("Password", { exact: true }).fill("wrong-fake-password");
    await page.getByRole("button", { name: "Log In" }).click();
    await expect(page.getByText("Invalid email or password.").first()).toBeVisible();

    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Log In" }).click();
    await expect(page).not.toHaveURL(/\/login$/);
    await expectNoPasswordAnywhere(page, context);
  });

  test("after sign-up, and server answers never echo it", async ({ page, context }) => {
    const answers: string[] = [];
    // Server Actions are POSTs that carry a next-action header. Playwright cannot read their
    // streamed answers from the page, so fetch them here, note the body, and pass it on.
    await page.route("**/signup**", async (route) => {
      const request = route.request();
      if (request.method() !== "POST" || !request.headers()["next-action"]) return route.continue();
      const response = await route.fetch();
      answers.push(await response.text());
      return route.fulfill({ response });
    });

    // A weak password (the mock rejects addresses starting "weak"), then a good sign-up.
    for (const prefix of ["weak", "signedup"]) {
      await page.goto("/signup");
      await page.getByLabel("Full Name").fill("Test Person");
      await page.getByLabel("Phone").fill("+91 98765 43210");
      await page.getByLabel("Email").fill(`${prefix}-${Date.now()}@example.com`);
      await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
      await page.getByLabel("Confirm password").fill(PASSWORD);
      await page.getByRole("button", { name: "Create Account" }).click();
      await expect(
        prefix === "weak"
          ? page.getByText("Please choose a stronger password").first()
          : page.getByRole("heading", { name: "Check your email to confirm your account" }),
      ).toBeVisible();
    }

    expect(answers).toHaveLength(2);
    for (const answer of answers) expect(answer).not.toContain(PASSWORD);
    await expectNoPasswordAnywhere(page, context);
  });

  test("after a rejected password reset", async ({ page, context }) => {
    await openFixtureRecovery(page);
    await page.getByLabel("New password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm new password").fill("a-different-fake-one");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText("Passwords do not match")).toBeVisible();
    await expectNoPasswordAnywhere(page, context);
  });
});

// Reset by email: forgot password -> email with a one-time link -> /auth/confirm -> /reset-password.
// The mock plays Supabase (support/mock-supabase.mjs): /auth/v1/recover emails a real link to
// registered addresses only, each link works once, and a changed password is what sign-in checks.
test.describe("reset password by email", () => {
  const SENT = "If an account exists for that address, we've sent a link to reset your password.";
  const EXPIRED = "That reset link has expired";
  const OLD_PASSWORD = "an-old-fake-password1";
  const NEW_PASSWORD = "a-brand-new-fake-password1";

  // Reset emails are limited to 5 an hour per IP: give each test its own.
  test.beforeEach(async ({ page }) => {
    await page.setExtraHTTPHeaders({
      "x-real-ip": `10.9.${Math.floor(Math.random() * 255)}.1`,
    });
  });

  const newAddress = () => `reset-${randomUUID().slice(0, 8)}@example.com`;

  async function register(email: string, password = OLD_PASSWORD) {
    const query = new URLSearchParams({ email, password });
    await fetch(`${MOCK_SUPABASE_URL}/__register?${query}`);
  }

  /** Asks for a reset link on /forgot-password; returns what the page answered. */
  async function requestReset(page: Page, email: string) {
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    const answer = page.getByRole("status");
    await expect(answer).toContainText(SENT);
    return answer.innerText();
  }

  /** The path of the link in the reset email "sent" to this address. */
  async function resetLink(email: string) {
    await expect.poll(async () => (await emailsTo(email)).length).toBe(1);
    const [mail] = await emailsTo(email);
    const link = new URL(mail.text.split(": ")[1]);
    return `${link.pathname}${link.search}`;
  }

  async function signInWith(page: Page, email: string, password: string) {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Log In" }).click();
  }

  async function chooseNewPassword(page: Page, password: string) {
    await page.getByLabel("New password", { exact: true }).fill(password);
    await page.getByLabel("Confirm new password").fill(password);
    await page.getByRole("button", { name: "Save new password" }).click();
  }

  /** Registers an account, asks for a reset and opens the link: ends on /reset-password. */
  async function openResetPage(page: Page) {
    const email = newAddress();
    await register(email);
    await requestReset(page, email);
    await confirmEmailLink(page, await resetLink(email));
    await expect(page).toHaveURL(/\/reset-password$/);
    return email;
  }

  const expectExpiredNotice = async (page: Page) => {
    await expect(page).toHaveURL(/\/forgot-password\?error=expired$/);
    await expect(page.getByRole("alert").filter({ hasText: EXPIRED })).toBeVisible();
    await expect(page.getByRole("button", { name: "Send reset link" })).toBeVisible();
  };

  test("answers the same for a known and an unknown address, and hides Supabase's errors", async ({
    page,
  }) => {
    const known = newAddress();
    await register(known);
    // "limited…" makes the mock answer 429 over_email_send_rate_limit, as Supabase does per address.
    const addresses = [known, newAddress(), `limited-${randomUUID().slice(0, 8)}@example.com`];
    const answers = [];
    for (const email of addresses) answers.push(await requestReset(page, email));

    expect(new Set(answers).size).toBe(1);
    expect(await emailsTo(known)).toHaveLength(1);
    expect(await emailsTo(addresses[1])).toHaveLength(0);
    expect(await emailsTo(addresses[2])).toHaveLength(0);
  });

  test("a reset link, a new password, then sign-in with it (and not the old one)", async ({
    page,
    context,
  }) => {
    const email = await openResetPage(page);
    await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
    const [grant] = (await context.cookies()).filter(({ name }) => name === "password-recovery");
    expect(Boolean(grant)).toBe(true);
    await chooseNewPassword(page, NEW_PASSWORD);
    await expect(page).toHaveURL(/\/profile$/);
    // Reinsert the pre-submit cookie. A cleared browser cookie alone would not prevent replay.
    await context.addCookies([grant]);
    await page.goto("/reset-password");
    await expectExpiredNotice(page);

    // Every other session of the account was signed out.
    const urls: string[] = (await (await fetch(`${MOCK_SUPABASE_URL}/__urls-seen`)).json()).urls;
    expect(urls).toContain("/auth/v1/logout?scope=others");

    await context.clearCookies();
    await signInWith(page, email, OLD_PASSWORD);
    await expect(page.getByText("Invalid email or password.").first()).toBeVisible();
    await signInWith(page, email, NEW_PASSWORD);
    await expect(page).not.toHaveURL(/\/login$/);
  });

  test("an invalid link sends the member to ask for a new one", async ({ page, request }) => {
    await confirmEmailLink(page, "/auth/confirm?token_hash=recovery%3Anot-a-real-token&type=recovery");
    await expectExpiredNotice(page);
    expect(await (await request.get("/api/me")).json()).toEqual({ user: null });
  });

  test("a link works once", async ({ page, context }) => {
    const email = newAddress();
    await register(email);
    await requestReset(page, email);
    const link = await resetLink(email);

    await confirmEmailLink(page, link);
    await expect(page).toHaveURL(/\/reset-password$/);
    // Opened again (here with no session, as in another browser), the same link is dead.
    await context.clearCookies();
    await confirmEmailLink(page, link);
    await expectExpiredNotice(page);
  });

  test("a link of another type is not a reset link", async ({ page }) => {
    const email = newAddress();
    await register(email);
    await requestReset(page, email);
    const link = (await resetLink(email)).replace("type=recovery", "type=email");
    await confirmEmailLink(page, link);
    await expect(page).toHaveURL(/\/login\?error=confirmation_failed$/);
  });

  test("a weak password is refused under the password field", async ({ page }) => {
    await openResetPage(page);
    await chooseNewPassword(page, "weak-fake-password1");
    await expect(page.getByText("Please choose a stronger password").first()).toBeVisible();
    await expect(page).toHaveURL(/\/reset-password$/);
  });

  test("the current password is refused", async ({ page }) => {
    const email = newAddress();
    await register(email);
    await requestReset(page, email);
    await confirmEmailLink(page, await resetLink(email));
    await chooseNewPassword(page, OLD_PASSWORD);
    await expect(
      page.getByText("Please choose a different password from your current one").first(),
    ).toBeVisible();
  });

  test("a mismatched confirmation is refused before anything is sent", async ({ page }) => {
    await openResetPage(page);
    await page.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel("Confirm new password").fill(`${NEW_PASSWORD}-typo`);
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText("Passwords do not match")).toBeVisible();
    await expect(page).toHaveURL(/\/reset-password$/);
  });

  test("/reset-password without a session sends the member to /forgot-password", async ({
    page,
  }) => {
    await page.goto("/reset-password");
    await expectExpiredNotice(page);
    await expect(page.getByLabel("New password")).toHaveCount(0);
    // The notice only shows after a dead link, not on a normal visit.
    await page.goto("/forgot-password");
    await expect(page.getByText(EXPIRED)).toHaveCount(0);
  });
});
