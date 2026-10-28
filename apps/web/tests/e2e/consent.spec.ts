import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { completeProfileSchema } from "@ayurshuddhi/shared/schemas/completeProfile";
import { passwordSchema } from "@ayurshuddhi/shared/schemas/password";
import { signUpSchema } from "@ayurshuddhi/shared/schemas/signup";
import { PRIVACY_VERSION, TERMS_VERSION, consentRows, profileRow, seedMember } from "./support/db";
import { tomorrow } from "./support/availability";
import { idForEmail } from "./support/ids.mjs";
import { MOCK_SUPABASE_URL, newTestUser, signIn, type TestUser } from "./support/session";
import { TURNSTILE_TOKEN } from "./support/turnstile";

// The app server uses the local Supabase Auth mock and the in-memory test database
// (tests/e2e/support), so consent rows written here never reach the real project.

// The accessible name also carries the links' "(opens in a new tab)" hints.
const CONSENT_LABEL = /^I have read and accept the Terms & Conditions/;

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

async function fillSignUp(page: Page, email: string) {
  await page.getByLabel("Full Name").fill("Test Person");
  await page.getByLabel("Phone").fill(SIGNUP_PHONE);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("a-strong-password1");
  await page.getByLabel("Confirm password").fill("a-strong-password1");
}

test.describe("consent rules", () => {
  const profile = { fullName: "Test Person", phone: "+91 98765 43210" };

  test("only an explicit true counts as consent (the checkbox)", () => {
    for (const consent of [false, "true", 1, "on", null, undefined]) {
      expect(
        completeProfileSchema.safeParse({ ...profile, consent }).success,
        String(consent),
      ).toBe(false);
    }
    expect(completeProfileSchema.safeParse({ ...profile, consent: true }).success).toBe(true);
    // Email sign-up has no checkbox: creating the account is the agreement, so the schema asks for
    // no consent field and drops one if it is sent.
    const account = {
      ...profile,
      email: "a@example.com",
      password: "a-strong-password1",
      turnstileToken: TURNSTILE_TOKEN,
    };
    expect(signUpSchema.safeParse(account).success).toBe(true);
    expect(signUpSchema.parse({ ...account, consent: true })).not.toHaveProperty("consent");
  });

  test("passwords are 10 to 72 characters", () => {
    expect(passwordSchema.safeParse(`${"a".repeat(8)}1`).success).toBe(false);
    expect(passwordSchema.safeParse(`${"a".repeat(9)}1`).success).toBe(true);
    expect(passwordSchema.safeParse(`${"a".repeat(71)}1`).success).toBe(true);
    expect(passwordSchema.safeParse(`${"a".repeat(72)}1`).success).toBe(false);
  });
});

const CHECK_EMAIL_HEADING = "Check your email to confirm your account";
const SIGNUP_PHONE = "+91 98765 43210";

test.describe("email sign-up", () => {
  // Sign-ups are limited to 5 an hour per IP: give each test its own.
  test.beforeEach(async ({ page }) => {
    await page.setExtraHTTPHeaders({
      "x-real-ip": `10.4.${Math.floor(Math.random() * 255)}.1`,
    });
  });

  async function submitSignUp(page: Page, email: string) {
    await page.goto("/signup");
    await fillSignUp(page, email);
    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page.getByRole("heading", { name: CHECK_EMAIL_HEADING })).toBeVisible();
  }

  function confirmUrl(id: string, email: string) {
    return `/auth/confirm?token_hash=${encodeURIComponent(`valid:${id}:${email}`)}&type=email`;
  }

  test("has no checkbox: creating an account is the agreement", async ({ page }) => {
    await page.goto("/signup?consent=true&consent=1");
    await expect(page.getByRole("checkbox")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "How we use your information" })).toBeVisible();

    // By role: while a page streams in, React holds a hidden copy of it (hidden from roles).
    const agreement = page
      .getByRole("region", { name: "Create your account" })
      .locator("#signup-agreement");
    await expect(agreement).toContainText("By creating an account, you agree to our");
    await expect(agreement.getByRole("link", { name: /Terms & Conditions/ })).toHaveAttribute(
      "href",
      "/terms",
    );
    await expect(agreement.getByRole("link", { name: /Privacy Policy/ })).toHaveAttribute(
      "href",
      "/privacy-policy",
    );
  });

  test("signing up without ticking anything notes the terms version the server showed", async ({
    page,
  }) => {
    const email = `agreed-${Date.now()}@example.com`;
    await submitSignUp(page, email);

    const response = await fetch(
      `${MOCK_SUPABASE_URL}/__signup-data?email=${encodeURIComponent(email)}`,
    );
    const { data } = await response.json();
    // The versions come from the server's constants, not from the browser.
    expect(data).toEqual({
      full_name: "Test Person",
      // Parsed to the one canonical form, whatever the field showed.
      phone: "+919876543210",
      terms_version: TERMS_VERSION,
      privacy_version: PRIVACY_VERSION,
    });
  });

  test("every spelling of one mobile number is stored as the same +91 number", async ({ page }) => {
    for (const [index, spelling] of ["09876543210", "919876543210", "+91-98765-43210"].entries()) {
      const email = `spelling-${index}-${Date.now()}@example.com`;
      await page.goto("/signup");
      await fillSignUp(page, email);
      await page.getByLabel("Phone").fill(spelling);
      await page.getByRole("button", { name: "Create Account" }).click();
      await expect(page.getByRole("heading", { name: CHECK_EMAIL_HEADING })).toBeVisible();
      const response = await fetch(
        `${MOCK_SUPABASE_URL}/__signup-data?email=${encodeURIComponent(email)}`,
      );
      expect((await response.json()).data.phone, spelling).toBe("+919876543210");
    }
  });

  test("an unconfirmed sign-up leaves nothing in our tables", async ({ page }) => {
    // Anyone can type anyone's email: until the link is clicked, no profile or consent is stored.
    const email = `new-${Date.now()}@example.com`;
    await submitSignUp(page, email);
    expect(await consentRows(idForEmail(email))).toEqual([]);
    expect(await profileRow(idForEmail(email))).toBeUndefined();
  });

  test("confirming the email records the agreement and signs the member straight in", async ({
    page,
  }) => {
    const email = `confirmed-${Date.now()}@example.com`;
    const id = idForEmail(email);
    await submitSignUp(page, email);
    expect(await consentRows(id)).toEqual([]);

    await page.goto(confirmUrl(id, email));
    // No extra step: signed in and on the profile page.
    await expect(page).toHaveURL(/\/profile$/);
    expect((await page.request.get("/api/me")).status()).toBe(200);
    expect(await consentRows(id)).toEqual([
      {
        action: "granted",
        source: "signup",
        terms_version: TERMS_VERSION,
        privacy_version: PRIVACY_VERSION,
      },
    ]);
    expect(await profileRow(id)).toMatchObject({
      full_name: "Test Person",
      phone: "+919876543210",
    });
    expect((await profileRow(id))?.terms_accepted_at).not.toBeNull();
  });

  test("an account made under older terms is asked again", async ({ page }) => {
    // E.g. the terms changed between sign-up and confirmation.
    const email = `older-${Date.now()}@example.com`;
    const id = idForEmail(email);
    await fetch(`${MOCK_SUPABASE_URL}/auth/v1/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password: "a-strong-password1",
        data: {
          full_name: "Test Person",
          phone: SIGNUP_PHONE,
          terms_version: "2000-01-01",
          privacy_version: "2000-01-01",
        },
      }),
    });

    await page.goto(confirmUrl(id, email));
    await expect(page).toHaveURL(/\/signup\?complete=1&next=%2Fprofile$/);
    await expect(page.getByRole("checkbox", { name: CONSENT_LABEL })).not.toBeChecked();
    expect(await consentRows(id)).toEqual([]);
  });

  test("a confirmation with no sign-up consent on record still asks for it", async ({ page }) => {
    // An account made some other way: no versions in its metadata.
    const email = `confirmed-other-${Date.now()}@example.com`;
    const id = idForEmail(email);
    await page.goto(confirmUrl(id, email));
    // Email proven, no consent yet: straight to the one step that records it.
    await expect(page).toHaveURL(/\/signup\?complete=1&next=%2Fprofile$/);
    expect(await consentRows(id)).toEqual([]);

    await page.getByLabel("Phone").fill(SIGNUP_PHONE);
    const box = page.getByRole("checkbox", { name: CONSENT_LABEL });
    await expect(box).not.toBeChecked();
    await box.check();
    await page.getByRole("button", { name: "Save and continue" }).click();
    await expect(page).toHaveURL(/\/profile$/);
    expect(await consentRows(id)).toEqual([
      {
        action: "granted",
        source: "complete_profile",
        terms_version: TERMS_VERSION,
        privacy_version: PRIVACY_VERSION,
      },
    ]);
  });

  test("an already-registered email gets the same answer and no consent row", async ({ page }) => {
    const email = `existing-${Date.now()}@example.com`;
    await submitSignUp(page, email);
    expect(await consentRows(idForEmail(email))).toEqual([]);
  });
});

test.describe("Google sign-in", () => {
  test("a new Google account is sent to finish its profile and give consent", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = newTestUser({ provider: "google" });
    // The PKCE verifier the browser would have stored when Google sign-in started.
    const storageKey = `sb-${new URL(MOCK_SUPABASE_URL).hostname}-auth-token-code-verifier`;
    // Stored the way @supabase/ssr writes it: JSON, base64url-encoded.
    const verifier = `base64-${Buffer.from(JSON.stringify("e2e-verifier")).toString("base64url")}`;
    await context.addCookies([{ name: storageKey, value: verifier, url: baseURL! }]);

    await page.goto(
      `/auth/callback?code=${encodeURIComponent(`google:${user.id}:${user.email}`)}&next=/book`,
    );
    await expect(page).toHaveURL(/\/signup\?complete=1&next=%2Fbook$/);
    await expect(page.getByRole("heading", { name: "Finish your profile" })).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue(user.email);

    const box = page.getByRole("checkbox", { name: CONSENT_LABEL });
    await expect(box).not.toBeChecked();
    await page.getByLabel("Phone").fill("+91 98765 43210");
    await page.getByRole("button", { name: "Save and continue" }).click();
    await expect(page.getByText("Please tick the box to accept")).toBeVisible();

    await box.check();
    await page.getByRole("button", { name: "Save and continue" }).click();
    await expect(page).toHaveURL(/\/book$/);
    expect((await consentRows(user.id)).map((row) => [row.action, row.source])).toEqual([
      ["granted", "complete_profile"],
    ]);
    expect((await profileRow(user.id))?.terms_accepted_at).not.toBeNull();
  });

  test("a signed-in member without consent is sent from /book to give it, then back to the same URL", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = await signInAs(context, baseURL, { consent: "none" });
    const book = `/book?service=panchakarma&date=${tomorrow()}`;
    await page.goto(book);
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/signup" &&
        url.searchParams.get("complete") === "1" &&
        url.searchParams.get("next") === book,
    );
    await expect(page.getByRole("heading", { name: "Finish your profile" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Book consultation" })).toHaveCount(0);

    await page.getByRole("checkbox", { name: CONSENT_LABEL }).check();
    await page.getByRole("button", { name: "Save and continue" }).click();
    await expect(page).toHaveURL((url) => url.pathname + url.search === book);
    await expect(page.getByRole("button", { name: "Book consultation" })).toBeVisible();
    expect((await consentRows(user.id)).map((row) => [row.action, row.source])).toEqual([
      ["granted", "complete_profile"],
    ]);
  });
});

test.describe("gating", () => {
  const message = () => ({
    fullName: "Test Member",
    // Unique per message: the contact limiter counts per email as well as per IP.
    email: `member-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`,
    phone: "",
    subject: "General Inquiry",
    message: "Hello, I would like to know more about Panchakarma.",
    website: "",
    turnstileToken: TURNSTILE_TOKEN,
  });
  const fromNewIp = () => ({ "x-real-ip": `10.7.${Math.floor(Math.random() * 255)}.1` });

  for (const consent of ["none", "withdrawn", "outdated"] as const) {
    test(`/api/contact returns 403 consent_required (${consent})`, async ({
      page,
      context,
      baseURL,
    }) => {
      await signInAs(context, baseURL, { consent });
      const contact = await page.request.post("/api/contact", {
        data: message(),
        headers: fromNewIp(),
      });
      expect(contact.status()).toBe(403);
      expect((await contact.json()).code).toBe("consent_required");
    });
  }

  test("NUL and invisible characters in a message are a 400, not a 500", async ({
    page,
    context,
    baseURL,
  }) => {
    await signInAs(context, baseURL);
    const cases = [
      { message: "Hello\u0000 I would like to know more." },
      { message: "Hello\u200b I would like to know more." },
      { fullName: "Test\u0000 Member" },
      { fullName: "Test\u202e Member" },
      { fullName: "\u200b\u200b" },
      { fullName: "A\u3164" },
    ];
    for (const override of cases) {
      const contact = await page.request.post("/api/contact", {
        data: { ...message(), ...override },
        headers: fromNewIp(),
      });
      expect(contact.status(), JSON.stringify(override)).toBe(400);
    }
    // A message with new lines and tabs is fine.
    const fine = await page.request.post("/api/contact", {
      data: { ...message(), message: "Hello,\n\tI would like to know more about Panchakarma." },
      headers: fromNewIp(),
    });
    expect(fine.status(), await fine.text()).toBe(200);
  });

  test("an incomplete profile is refused first (profile_incomplete)", async ({
    page,
    context,
    baseURL,
  }) => {
    await signInAs(context, baseURL, { phone: null });
    const contact = await page.request.post("/api/contact", {
      data: message(),
      headers: fromNewIp(),
    });
    expect(contact.status()).toBe(403);
    expect((await contact.json()).code).toBe("profile_incomplete");
  });

  test("/book sends a member with no phone to finish their profile, then back to the same URL", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = await signInAs(context, baseURL, { phone: null });
    const book = `/book?service=panchakarma&date=${tomorrow()}`;
    await page.goto(book);
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/signup" &&
        url.searchParams.get("complete") === "1" &&
        url.searchParams.get("next") === book,
    );
    await expect(page.getByRole("heading", { name: "Finish your profile" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Book consultation" })).toHaveCount(0);

    await page.getByLabel("Phone").fill("+91 98765 43210");
    await page.getByRole("checkbox", { name: CONSENT_LABEL }).check();
    await page.getByRole("button", { name: "Save and continue" }).click();
    // Back on /book with the query it was opened with, and the form this time.
    await expect(page).toHaveURL((url) => url.pathname + url.search === book);
    await expect(page.getByRole("button", { name: "Book consultation" })).toBeVisible();
    expect((await profileRow(user.id))?.phone).toBe("+919876543210");
  });
});

test.describe("/profile consent", () => {
  test("withdraw writes a withdrawn row and gating blocks again; accepting again restores it", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = await signInAs(context, baseURL);
    await page.goto("/profile");
    const card = page.getByRole("region", { name: "Your consent" });
    await expect(card).toContainText("You have accepted our current Terms & Conditions");
    await expect(card.getByText("Accepted", { exact: true })).toBeVisible();

    // One click, then confirm.
    await card.getByRole("button", { name: "Withdraw consent" }).click();
    const dialog = page.getByRole("dialog", { name: "Withdraw your consent?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Withdraw consent" }).click();
    await expect(card).toContainText(
      "Consent withdrawn. You can't message us through the site until you accept again.",
    );
    // Still signed in, on the same page.
    await expect(page).toHaveURL(/\/profile$/);
    expect((await consentRows(user.id)).at(-1)).toMatchObject({
      action: "withdrawn",
      source: "profile",
    });
    expect((await profileRow(user.id))?.terms_accepted_at).toBeNull();

    const contactNow = () =>
      page.request.post("/api/contact", {
        data: {
          fullName: "Test Member",
          email: `member-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`,
          phone: "",
          subject: "General Inquiry",
          message: "Hello, I would like to know more about Panchakarma.",
          website: "",
          turnstileToken: TURNSTILE_TOKEN,
        },
        headers: { "x-real-ip": `10.8.${Math.floor(Math.random() * 255)}.1` },
      });
    const blocked = await contactNow();
    expect(blocked.status()).toBe(403);
    expect((await blocked.json()).code).toBe("consent_required");

    // Accept again from the profile page.
    await page.goto("/profile");
    const box = card.getByRole("checkbox", { name: CONSENT_LABEL });
    await expect(box).not.toBeChecked();
    await card.getByRole("button", { name: "Accept again" }).click();
    await expect(card.getByText("Please tick the box to accept")).toBeVisible();
    await box.check();
    await card.getByRole("button", { name: "Accept again" }).click();
    await expect(card).toContainText("You have accepted our current Terms & Conditions");
    expect((await consentRows(user.id)).at(-1)).toMatchObject({
      action: "granted",
      source: "profile",
    });
    expect((await contactNow()).status()).toBe(200);
  });

  test("an outdated consent asks the member to accept the new versions", async ({
    page,
    context,
    baseURL,
  }) => {
    await signInAs(context, baseURL, { consent: "outdated" });
    await page.goto("/profile");
    const card = page.getByRole("region", { name: "Your consent" });
    await expect(card).toContainText("have changed since you accepted them");
    await expect(card.getByRole("button", { name: "Accept again" })).toBeVisible();
    await expect(card).toContainText("Terms 2000-01-01");
  });

  test("offers a data deletion request by email", async ({ page, context, baseURL }) => {
    await signInAs(context, baseURL);
    await page.goto("/profile");
    await expect(page.getByRole("link", { name: "Request deletion of my data" })).toHaveAttribute(
      "href",
      "mailto:ayurshuddhiwellness@gmail.com?subject=Request%20to%20delete%20my%20data",
    );
  });
});

test.describe("passwords", () => {
  test("Forgot password? on the login page goes to /forgot-password", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL(/\/forgot-password$/);
  });

  for (const email of ["someone@example.com", "nobody-registered@example.com"]) {
    test(`forgot password gives the same answer for ${email}`, async ({ page }) => {
      await page.setExtraHTTPHeaders({
        "x-real-ip": `10.6.${Math.floor(Math.random() * 255)}.1`,
      });
      await page.goto("/forgot-password");
      await page.getByLabel("Email").fill(email);
      await page.getByRole("button", { name: "Send reset link" }).click();
      await expect(page.getByRole("status")).toContainText(
        "If an account exists for that address, we've sent a link to reset your password.",
      );
    });
  }

  test("reset password with a session validates the new password", async ({
    page,
    context,
    baseURL,
  }) => {
    await signInAs(context, baseURL);
    await page.goto("/reset-password");
    await page.getByLabel("New password", { exact: true }).fill("short");
    await page.getByLabel("Confirm new password").fill("different");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText("Password must be at least 10 characters")).toBeVisible();
    await expect(page.getByText("Passwords do not match")).toBeVisible();
  });
});

test.describe("legal pages", () => {
  for (const [path, title, version] of [
    ["/terms", "Terms & Conditions", TERMS_VERSION],
    ["/privacy-policy", "Privacy Policy", PRIVACY_VERSION],
  ] as const) {
    test(`${path} shows its version and no draft banner`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      // The copy has been legally reviewed (LEGAL_REVIEWED).
      await expect(page.getByText("Draft: pending legal review")).toHaveCount(0);
      // The header's "Version" entry (the date can also appear in the body text).
      await expect(page.locator("main dd").filter({ hasText: version }).first()).toHaveText(
        version,
      );
    });
  }
});
