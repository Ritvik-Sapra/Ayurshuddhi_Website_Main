import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { passwordSchema, resetPasswordSchema } from "@ayurshuddhi/shared/schemas/password";
import { signUpSchema } from "@ayurshuddhi/shared/schemas/signup";
import { MOCK_SUPABASE_URL, newTestUser, signIn } from "./support/session";
import { TURNSTILE_TOKEN } from "./support/turnstile";

// Passwords are only ever handled by Supabase Auth (here: the local mock in support/). The value
// below is a fake test password, not a credential for anything. The mock accepts it only for
// addresses starting "login-ok".
const PASSWORD = "a-strong-password";

test.describe("password rule (shared by the forms and the server actions)", () => {
  test("is 10 to 72 characters", () => {
    expect(passwordSchema.safeParse("a".repeat(9)).success).toBe(false);
    expect(passwordSchema.safeParse("a".repeat(10)).success).toBe(true);
    expect(passwordSchema.safeParse("a".repeat(72)).success).toBe(true);
    const tooLong = passwordSchema.safeParse("a".repeat(73));
    expect(tooLong.success).toBe(false);
    // One clear message, not two.
    expect(tooLong.error?.issues.map((issue) => issue.message)).toEqual([
      "Password must be 72 characters or fewer",
    ]);
  });

  test("is at most 72 bytes, because bcrypt ignores the rest", () => {
    // Devanagari letters are 3 bytes each, emoji 4.
    expect(passwordSchema.safeParse("आ".repeat(24)).success).toBe(true); // 72 bytes
    const hindi = passwordSchema.safeParse("आ".repeat(25)); // 75 bytes, only 25 characters
    expect(hindi.success).toBe(false);
    expect(hindi.error?.issues[0]?.message).toContain("72 bytes");
    expect(passwordSchema.safeParse("😀".repeat(18)).success).toBe(true); // 72 bytes
    expect(passwordSchema.safeParse("😀".repeat(19)).success).toBe(false); // 76 bytes
  });

  test("is never trimmed", () => {
    expect(passwordSchema.parse("  spaced out  ")).toBe("  spaced out  ");
    expect(passwordSchema.safeParse(" ".repeat(10)).success).toBe(true);
    expect(passwordSchema.safeParse(` ${"a".repeat(8)} `).success).toBe(true);
    expect(passwordSchema.safeParse(` ${"a".repeat(7)} `).success).toBe(false); // 9 characters
  });

  test("is the rule behind both sign-up and password reset", () => {
    const account = {
      fullName: "Test Person",
      phone: "+91 98765 43210",
      email: "a@example.com",
      turnstileToken: TURNSTILE_TOKEN,
    };
    expect(signUpSchema.safeParse({ ...account, password: "a".repeat(9) }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...account, password: "आ".repeat(25) }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...account, password: PASSWORD }).success).toBe(true);
    const reset = (password: string) =>
      resetPasswordSchema.safeParse({ password, confirmPassword: password }).success;
    expect(reset("a".repeat(9))).toBe(false);
    expect(reset("आ".repeat(25))).toBe(false);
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

  test("the reset page asks for new-password twice", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL!, newTestUser());
    await page.goto("/reset-password");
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
      "x-forwarded-for": `10.5.${Math.floor(Math.random() * 255)}.1`,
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

  test("after a rejected password reset", async ({ page, context, baseURL }) => {
    await signIn(context, baseURL!, newTestUser());
    await page.goto("/reset-password");
    await page.getByLabel("New password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Confirm new password").fill("a-different-fake-one");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText("Passwords do not match")).toBeVisible();
    await expectNoPasswordAnywhere(page, context);
  });
});
