import { confirmEmailLink } from "./support/confirm";
import { expect, test, type Page } from "./support/browser";
import { randomUUID } from "node:crypto";
import { notificationRows, seedMember, seedNotification } from "./support/db";
import { TEST_SITE_URL } from "./support/site";
import { emailsTo } from "./support/emails";
import { newTestUser } from "./support/session";

// The app server talks to the local Supabase Auth mock (tests/e2e/support/mock-supabase.mjs), so
// no confirmation token here is ever checked by the real project. A token_hash of
// "valid:<uuid>:<email>" signs that user in; anything else is an expired link. The same mock stands
// in for Resend, so the welcome email is checked here too and never leaves the machine.

const validHash = (email = `confirm-${Date.now()}@example.com`) => `valid:${randomUUID()}:${email}`;
const confirmUrl = (params: Record<string, string>) =>
  `/auth/confirm?${new URLSearchParams(params)}`;

// `.first()`: while a page streams in, React holds a hidden copy of it outside <main>.
const expiredNotice = (page: Page) =>
  page.getByText("This link expired or was already used").first();

async function expectFailure(page: Page) {
  await expect(page).toHaveURL(/\/login\?error=confirmation_failed$/);
  await expect(expiredNotice(page)).toBeVisible();
}

test.describe("/auth/confirm", () => {
  /** A confirmed member who can already book (profile and consent in the test database). */
  async function usableHash(type = "email") {
    const user = newTestUser();
    await seedMember(user);
    return { user, params: { token_hash: `valid:${user.id}:${user.email}`, type } };
  }

  test("a valid link signs a usable member in and goes to the profile", async ({ page }) => {
    const { params } = await usableHash();
    await confirmEmailLink(page, confirmUrl(params));
    await expect(page).toHaveURL(/\/profile$/);
    // The session cookie was set by the route: the member is signed in.
    expect((await page.request.get("/api/me")).status()).toBe(200);
  });

  test("a member with no consent yet is sent to the consent step first", async ({ page }) => {
    await confirmEmailLink(page, confirmUrl({ token_hash: validHash(), type: "email" }));
    await expect(page).toHaveURL(/\/signup\?complete=1&next=%2Fprofile$/);
    expect((await page.request.get("/api/me")).status()).toBe(200);
  });

  for (const type of ["email", "signup", "invite", "magiclink", "email_change"]) {
    test(`accepts type=${type}`, async ({ page }) => {
      const { params } = await usableHash(type);
      await confirmEmailLink(page, confirmUrl(params));
      await expect(page).toHaveURL(/\/profile$/);
    });
  }

  test("a recovery link goes to the new-password page", async ({ page }) => {
    await confirmEmailLink(page, confirmUrl({ token_hash: validHash(), type: "recovery" }));
    await expect(page).toHaveURL(/\/reset-password$/);
    await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  });

  test("follows a safe `next` path", async ({ page }) => {
    const { params } = await usableHash();
    await confirmEmailLink(page, confirmUrl({ ...params, next: "/terms" }));
    await expect(page).toHaveURL(/\/terms$/);
  });

  for (const next of ["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)"]) {
    test(`ignores an unsafe next (${next})`, async ({ page }) => {
      const { params } = await usableHash();
      await confirmEmailLink(page, confirmUrl({ ...params, next }));
      await expect(page).toHaveURL(/localhost:\d+\/profile$/);
    });
  }

  test("an expired or already-used token fails", async ({ page }) => {
    await confirmEmailLink(page, confirmUrl({ token_hash: "used-token", type: "email" }));
    await expectFailure(page);
    expect(await (await page.request.get("/api/me")).json()).toEqual({ user: null });
  });

  for (const [label, params] of [
    ["no token_hash", { type: "email" }],
    ["no type", { token_hash: "valid:x:y" }],
    ["an unknown type", { token_hash: "valid:x:y", type: "bogus" }],
    ["an empty token_hash", { token_hash: "", type: "email" }],
  ] as const) {
    test(`fails with ${label}`, async ({ page }) => {
      await confirmEmailLink(page, confirmUrl({ ...params }));
      await expectFailure(page);
    });
  }

  test("is public: a visitor with no session reaches it without a login redirect", async ({
    request,
  }) => {
    const response = await request.get(confirmUrl({ token_hash: "used-token", type: "email" }), {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(200);
    expect(response.headers()["set-cookie"]).toBeUndefined();
  });
});

test.describe("welcome email after a confirmed sign-up", () => {
  async function confirm(page: Page, type: string, email?: string) {
    await page.context().clearCookies();
    const user = newTestUser(email ? { email } : {});
    await seedMember(user);
    await confirmEmailLink(
      page,
      confirmUrl({ token_hash: `valid:${user.id}:${user.email}`, type }),
    );
    return user;
  }

  test("a stalled welcome email releases the database and records failure", async ({ page }) => {
    const user = await confirm(page, "signup", `hangmail-${randomUUID()}@example.com`);
    await expect
      .poll(async () => (await notificationRows(user.id)).map((row) => row.status), {
        timeout: 15_000,
      })
      .toEqual(["failed"]);
    await expect(page).toHaveURL(/\/profile$/);
    // This request uses the same web DB pool that the email transaction reserved.
    const response = await page.request.get("/api/me", { timeout: 5_000 });
    expect(response.ok()).toBe(true);
    expect((await response.json()).email).toBe(user.email);
    expect(await emailsTo(user.email)).toHaveLength(0);
  });

  for (const type of ["signup", "email"]) {
    test(`type=${type} sends one welcome email and logs it`, async ({ page }) => {
      const user = await confirm(page, type);
      await expect(page).toHaveURL(/\/profile$/);

      // Sent after the redirect, so wait for it.
      await expect.poll(async () => (await emailsTo(user.email)).length).toBe(1);
      const [email] = await emailsTo(user.email);
      expect(email.from).toBe("AyurShuddhi Wellness <no-reply@ayurshuddhiwellness.com>");
      expect(email.subject).toBe("Welcome to AyurShuddhi Wellness");

      // Email links use the configured canonical origin.
      expect(email.html).toContain(`href="${TEST_SITE_URL}/book"`);
      expect(email.text).toContain(`Request a consultation: ${TEST_SITE_URL}/book`);

      for (const body of [email.html, email.text]) {
        expect(body).toContain("Your account is ready");
        expect(body).toContain("Your email is confirmed and your account is now active.");
        for (const title of [
          "Request a consultation online",
          "Save your details once",
          "Reach the clinic directly",
          "Manage it all in one place",
        ]) {
          expect(body).toContain(title);
        }
        expect(body).toContain(
          "You received this email because you created an account on ayurshuddhiwellness.com.",
        );
      }

      // Table-based, inline styles only, in the brand colours, with hidden preview text.
      expect(email.html).not.toMatch(/<style|class=/);
      expect(email.html).toContain('role="presentation"');
      for (const colour of ["#FAF8F5", "#E8E4DC", "#3F5E50", "#1E2220"]) {
        expect(email.html).toContain(colour);
      }
      expect(email.html).toMatch(/display:none[^>]*>Your email is confirmed/);
      expect(email.html).toContain("AYURSHUDDHI");

      await expect
        .poll(async () => (await notificationRows(user.id)).map((row) => row.status))
        .toEqual(["sent"]);
      const [row] = await notificationRows(user.id);
      expect(row).toMatchObject({ channel: "email", template: "welcome_email", error: null });
      expect(row.provider_id).toMatch(/^email_\d+$/);
    });
  }

  test("other link types (recovery, invite, magic link, email change) send nothing", async ({
    page,
  }) => {
    const users = [];
    for (const type of ["recovery", "invite", "magiclink", "email_change"]) {
      users.push(await confirm(page, type));
    }
    // Control: a sign-up link confirmed afterwards, so its email proves the others had their chance.
    const control = await confirm(page, "signup");
    await expect.poll(async () => (await emailsTo(control.email)).length).toBe(1);
    await page.waitForTimeout(500);
    for (const user of users) {
      expect(await emailsTo(user.email)).toHaveLength(0);
      expect(await notificationRows(user.id)).toHaveLength(0);
    }
  });

  test("a member who was already sent a welcome email is not sent another", async ({ page }) => {
    // E.g. they joined with Google first and are now confirming the same account by email.
    const user = newTestUser();
    await seedMember(user);
    await seedNotification(user.id, "sent");
    await confirmEmailLink(
      page,
      confirmUrl({ token_hash: `valid:${user.id}:${user.email}`, type: "signup" }),
    );
    await expect(page).toHaveURL(/\/profile$/);

    // Control: a second member's email proves the first one's had its chance to go out.
    const control = await confirm(page, "signup");
    await expect.poll(async () => (await emailsTo(control.email)).length).toBe(1);
    await page.waitForTimeout(500);
    expect(await emailsTo(user.email)).toHaveLength(0);
    expect(await notificationRows(user.id)).toHaveLength(1);
  });

  test("an earlier failed attempt does not block a later one", async ({ page }) => {
    const user = newTestUser();
    await seedMember(user);
    await seedNotification(user.id, "failed");
    await confirmEmailLink(
      page,
      confirmUrl({ token_hash: `valid:${user.id}:${user.email}`, type: "signup" }),
    );

    await expect.poll(async () => (await emailsTo(user.email)).length).toBe(1);
    await expect
      .poll(async () => (await notificationRows(user.id)).map((row) => row.status))
      .toEqual(["failed", "sent"]);
  });

  test("a failed email never blocks sign-in and is logged without the address", async ({
    page,
  }) => {
    const user = await confirm(page, "signup", `failmail-${Date.now()}@example.com`);
    await expect(page).toHaveURL(/\/profile$/);
    expect((await page.request.get("/api/me")).status()).toBe(200);

    await expect
      .poll(async () => (await notificationRows(user.id)).map((row) => row.status))
      .toEqual(["failed"]);
    const [row] = await notificationRows(user.id);
    expect(row).toMatchObject({ template: "welcome_email", provider_id: null });
    expect(row.error).toBe("validation_error");
    expect(await emailsTo(user.email)).toHaveLength(0);
  });
});

test.describe("resend confirmation on /login", () => {
  test("is not shown on a normal visit", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText("This link expired or was already used")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Resend confirmation email" })).toHaveCount(0);
  });

  test("sends a new link and gives the same answer for any address", async ({ page }) => {
    for (const email of ["someone@example.com", "nobody-registered@example.com"]) {
      await page.setExtraHTTPHeaders({
        "x-real-ip": `10.5.${Math.floor(Math.random() * 255)}.1`,
      });
      await page.goto("/login?error=confirmation_failed");
      await expect(expiredNotice(page)).toBeVisible();
      await page.getByLabel("Email").first().fill(email);
      await page.getByRole("button", { name: "Resend confirmation email" }).click();
      await expect(page.getByRole("status")).toContainText(
        "If that address has an account waiting to be confirmed, we've sent it a new link.",
      );
    }
  });

  test("validates the address", async ({ page }) => {
    await page.goto("/login?error=confirmation_failed");
    await page.getByRole("button", { name: "Resend confirmation email" }).click();
    await expect(page.getByText("Please enter your email address")).toBeVisible();
  });

  test("answers Supabase's per-address email rate limit like success (no account enumeration)", async ({
    page,
  }) => {
    await page.setExtraHTTPHeaders({
      "x-real-ip": `10.4.${Math.floor(Math.random() * 255)}.1`,
    });
    await page.goto("/login?error=confirmation_failed");
    await page.getByLabel("Email").first().fill("limited@example.com");
    await page.getByRole("button", { name: "Resend confirmation email" }).click();
    // The same answer as for any address: nothing says this one was just emailed.
    await expect(page.getByText("Check your email")).toBeVisible();
    await expect(page.getByText("Please wait a minute")).toHaveCount(0);
  });
});

test.describe("email sign-up confirmation", () => {
  async function fillSignUp(page: Page, email: string, beforeSubmit?: () => Promise<void>) {
    await page.getByLabel("Full Name").fill("Test Person");
    await page.getByLabel("Phone").fill("+91 98765 43210");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill("a-strong-password1");
    await page.getByLabel("Confirm password").fill("a-strong-password1");
    await beforeSubmit?.();
    await page.getByRole("button", { name: "Create Account" }).click();
  }

  test.beforeEach(async ({ page }) => {
    await page.setExtraHTTPHeaders({
      "x-real-ip": `10.3.${Math.floor(Math.random() * 255)}.1`,
    });
  });

  /** The card after an email sign-up: only the confirmation, nothing else to act on. */
  async function expectOnlyConfirmation(page: Page) {
    const card = page.locator("main section[aria-labelledby='signup-title']").last();
    await expect(
      card.getByRole("heading", { level: 1, name: "Check your email to confirm your account" }),
    ).toBeVisible();
    await expect(card.getByRole("status")).toContainText("We've sent a confirmation link");
    await expect(card.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
    await expect(card.getByRole("button", { name: "Create Account" })).toHaveCount(0);
    await expect(card.getByLabel("Email")).toHaveCount(0);
    await expect(card.getByRole("link", { name: "Log in" })).toHaveCount(0);
    await expect(card.getByText("Create your account")).toHaveCount(0);
  }

  test("shows only the check-your-email message, without redirecting", async ({ page }) => {
    await page.goto("/signup");
    await fillSignUp(page, `fresh-${Date.now()}@example.com`);
    await expectOnlyConfirmation(page);
    await expect(page).toHaveURL(/\/signup$/);
  });

  test("an already-registered address sees the same card", async ({ page }) => {
    await page.goto("/signup");
    await fillSignUp(page, `existing-${Date.now()}@example.com`);
    await expectOnlyConfirmation(page);
  });

  async function signUpReachedSupabase(email: string): Promise<boolean> {
    const response = await fetch(
      `http://localhost:54329/__signup-seen?email=${encodeURIComponent(email)}`,
    );
    return (await response.json()).seen;
  }

  test("a real sign-up reaches Supabase", async ({ page }) => {
    const email = `real-${Date.now()}@example.com`;
    await page.goto("/signup");
    await fillSignUp(page, email);
    await expectOnlyConfirmation(page);
    expect(await signUpReachedSupabase(email)).toBe(true);
    // The welcome email waits for the confirmed link: nothing is sent at sign-up.
    expect(await emailsTo(email)).toHaveLength(0);
  });

  test("a bot that fills the honeypot looks successful but never reaches Supabase", async ({
    page,
  }) => {
    const email = `bot-${Date.now()}@example.com`;
    await page.goto("/signup");
    await fillSignUp(page, email, async () => {
      // Hidden from people (off-screen, aria-hidden): force the fill, as a bot would, and only
      // once the page has settled (the form resets fields that were filled before it loaded).
      const honeypot = page.locator("main #signup-website");
      await expect(honeypot).toHaveCount(1);
      await honeypot.fill("http://spam.example", { force: true });
    });
    await expectOnlyConfirmation(page);
    // No account, no confirmation email: Supabase was never contacted.
    expect(await signUpReachedSupabase(email)).toBe(false);
  });

  test("a weak password shows a field error", async ({ page }) => {
    await page.goto("/signup");
    await fillSignUp(page, `weak-${Date.now()}@example.com`);
    await expect(page.getByText("Please choose a stronger password").first()).toBeVisible();
    await expect(page.getByText("Check your email to confirm your account")).toHaveCount(0);
    // Still the sign-up form, so the member can fix the password.
    await expect(page.getByRole("button", { name: "Create Account" })).toBeVisible();
  });

  test("a per-address rate limit gets the same answer as success (no account enumeration)", async ({
    page,
  }) => {
    await page.goto("/signup");
    await fillSignUp(page, `ratelimited-${Date.now()}@example.com`);
    await expectOnlyConfirmation(page);
    await expect(page.getByText("Too many sign-up attempts")).toHaveCount(0);
  });
});
