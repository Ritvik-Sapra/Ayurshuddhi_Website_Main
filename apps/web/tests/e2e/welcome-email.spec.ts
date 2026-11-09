import { TEST_SITE_URL } from "./support/site";
import { expect, test, type Browser, type BrowserContext } from "./support/browser";
import { notificationRows, seedMember, seedNotification } from "./support/db";
import { emailsTo } from "./support/emails";
import { MOCK_SUPABASE_URL, newTestUser, type TestUser } from "./support/session";

// The welcome email also goes to new Google sign-ups. /auth/callback runs on every Google log-in,
// so it must send only for a brand-new account and never to a member who was already sent one.
// "Resend" is the mock in tests/e2e/support/mock-supabase.mjs: nothing leaves the machine.

/**
 * Runs /auth/callback as Google would after sign-in. The code names the user; ":returning" is an
 * account that has existed for months (see the mock). Returns the redirect target.
 */
async function googleCallback(
  context: BrowserContext,
  baseURL: string,
  user: TestUser,
  age?: "returning",
): Promise<string> {
  // The PKCE verifier the browser would have stored when Google sign-in started, written the way
  // @supabase/ssr writes it: JSON, base64url-encoded.
  const storageKey = `sb-${new URL(MOCK_SUPABASE_URL).hostname}-auth-token-code-verifier`;
  const verifier = `base64-${Buffer.from(JSON.stringify("e2e-verifier")).toString("base64url")}`;
  await context.addCookies([{ name: storageKey, value: verifier, url: baseURL }]);

  const code = ["google", user.id, user.email, age].filter(Boolean).join(":");
  const response = await context.request.get(
    `/auth/callback?code=${encodeURIComponent(code)}&next=/book`,
    { maxRedirects: 0 },
  );
  expect(response.status()).toBe(307);
  return response.headers().location;
}

/** A new Google member (profile in the test database, no consent yet, like a real first sign-in). */
async function newGoogleMember(overrides: Partial<TestUser> = {}) {
  const user = newTestUser({ provider: "google", ...overrides });
  await seedMember(user, { consent: "none" });
  return user;
}

/**
 * Waits until the emails queued before this call have had their chance to go out: signs a control
 * member in with Google (in its own browser context) and waits for that member's welcome email.
 */
async function settle(browser: Browser, baseURL: string) {
  const context = await browser.newContext({ baseURL });
  const control = await newGoogleMember();
  await googleCallback(context, baseURL, control);
  await expect.poll(async () => (await emailsTo(control.email)).length).toBe(1);
  await context.close();
}

test.describe("welcome email for Google sign-ups", () => {
  test("a new Google account gets one welcome email and a log row", async ({
    context,
    baseURL,
  }) => {
    const user = await newGoogleMember();
    // Login is not delayed or changed: a new member still goes on to finish their profile.
    expect(await googleCallback(context, baseURL!, user)).toContain(
      "/signup?complete=1&next=%2Fbook",
    );

    await expect.poll(async () => (await emailsTo(user.email)).length).toBe(1);
    const [email] = await emailsTo(user.email);
    expect(email.subject).toBe("Welcome to AyurShuddhi Wellness");
    expect(email.html).toContain(`href="${TEST_SITE_URL}/book"`);

    await expect
      .poll(async () => (await notificationRows(user.id)).map((row) => row.status))
      .toEqual(["sent"]);
    const [row] = await notificationRows(user.id);
    expect(row).toMatchObject({ channel: "email", template: "welcome_email", error: null });
    expect(row.provider_id).toMatch(/^email_\d+$/);
  });

  test("a member who joined earlier is not emailed when they log in again", async ({
    browser,
    context,
    baseURL,
  }) => {
    // Never sent a welcome email (they joined before this existed), but not new either.
    const user = await newGoogleMember();
    await googleCallback(context, baseURL!, user, "returning");

    await settle(browser, baseURL!);
    expect(await emailsTo(user.email)).toHaveLength(0);
    expect(await notificationRows(user.id)).toHaveLength(0);
  });

  test("signing in again never sends a second email", async ({ browser, context, baseURL }) => {
    const user = await newGoogleMember();
    await googleCallback(context, baseURL!, user);
    await expect.poll(async () => (await emailsTo(user.email)).length).toBe(1);
    await expect
      .poll(async () => (await notificationRows(user.id)).map((row) => row.status))
      .toEqual(["sent"]);

    // Even if a later sign-in looks like a first one, the log row stops it.
    await googleCallback(context, baseURL!, user);
    await googleCallback(context, baseURL!, user, "returning");
    await settle(browser, baseURL!);
    expect(await emailsTo(user.email)).toHaveLength(1);
    expect(await notificationRows(user.id)).toHaveLength(1);
  });

  test("email sign-up and then Google with the same account sends one email in total", async ({
    browser,
    context,
    baseURL,
  }) => {
    const user = await newGoogleMember({ provider: "email" });
    const response = await context.request.post(
      `/auth/confirm?${new URLSearchParams({ token_hash: `valid:${user.id}:${user.email}`, type: "signup" })}`,
      { maxRedirects: 0, headers: { origin: baseURL! } },
    );
    expect(response.status()).toBe(303);
    await expect.poll(async () => (await emailsTo(user.email)).length).toBe(1);
    await expect
      .poll(async () => (await notificationRows(user.id)).map((row) => row.status))
      .toEqual(["sent"]);

    // The same address later signs in with Google (Supabase links it to the same user).
    await googleCallback(context, baseURL!, user);
    await googleCallback(context, baseURL!, user, "returning");
    await settle(browser, baseURL!);
    expect(await emailsTo(user.email)).toHaveLength(1);
    expect(await notificationRows(user.id)).toHaveLength(1);
  });

  test("a Google member already sent one is not emailed by the email link either", async ({
    browser,
    context,
    baseURL,
  }) => {
    const user = await newGoogleMember();
    await seedNotification(user.id, "sent");
    const response = await context.request.post(
      `/auth/confirm?${new URLSearchParams({ token_hash: `valid:${user.id}:${user.email}`, type: "email" })}`,
      { maxRedirects: 0, headers: { origin: baseURL! } },
    );
    expect(response.status()).toBe(303);

    await settle(browser, baseURL!);
    expect(await emailsTo(user.email)).toHaveLength(0);
    expect(await notificationRows(user.id)).toHaveLength(1);
  });

  test("a failed email never blocks Google login and is logged without the address", async ({
    context,
    baseURL,
  }) => {
    const user = await newGoogleMember({ email: `failmail-${Date.now()}@example.com` });
    expect(await googleCallback(context, baseURL!, user)).toContain("/signup?complete=1");

    await expect
      .poll(async () => (await notificationRows(user.id)).map((row) => row.status))
      .toEqual(["failed"]);
    const [row] = await notificationRows(user.id);
    expect(row.error).toBe("validation_error");
    expect(row.provider_id).toBeNull();
  });
});
