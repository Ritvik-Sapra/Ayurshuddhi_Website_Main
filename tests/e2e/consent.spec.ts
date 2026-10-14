import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { completeProfileSchema } from "../../src/shared/schemas/completeProfile";
import { passwordSchema } from "../../src/shared/schemas/password";
import { signUpSchema } from "../../src/shared/schemas/signup";
import { PRIVACY_VERSION, TERMS_VERSION, consentRows, profileRow, seedMember } from "./support/db";
import { idForEmail } from "./support/ids.mjs";
import { MOCK_SUPABASE_URL, newTestUser, signIn, type TestUser } from "./support/session";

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
  await page.getByLabel("Phone").fill("+91 98765 43210");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-strong-password");
}

test.describe("consent rules", () => {
  const profile = { fullName: "Test Person", phone: "+91 98765 43210" };

  test("only an explicit true counts as consent", () => {
    for (const consent of [false, "true", 1, "on", null, undefined]) {
      expect(
        completeProfileSchema.safeParse({ ...profile, consent }).success,
        String(consent),
      ).toBe(false);
    }
    expect(completeProfileSchema.safeParse({ ...profile, consent: true }).success).toBe(true);
    const account = { ...profile, email: "a@example.com", password: "a-strong-password" };
    expect(signUpSchema.safeParse({ ...account, consent: "true" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...account, consent: true }).success).toBe(true);
  });

  test("passwords are 10 to 72 characters", () => {
    expect(passwordSchema.safeParse("a".repeat(9)).success).toBe(false);
    expect(passwordSchema.safeParse("a".repeat(10)).success).toBe(true);
    expect(passwordSchema.safeParse("a".repeat(72)).success).toBe(true);
    expect(passwordSchema.safeParse("a".repeat(73)).success).toBe(false);
  });
});

test.describe("email sign-up", () => {
  test("the consent box starts unticked and sign-up is blocked without it", async ({ page }) => {
    await page.goto("/signup?consent=true&consent=1");
    const box = page.getByRole("checkbox", { name: CONSENT_LABEL });
    // Not pre-ticked, and not settable from the URL.
    await expect(box).not.toBeChecked();
    await expect(page.getByRole("heading", { name: "How we use your information" })).toBeVisible();

    const email = `blocked-${Date.now()}@example.com`;
    await fillSignUp(page, email);
    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page.getByText("Please tick the box to accept")).toBeVisible();
    expect(await consentRows(idForEmail(email))).toEqual([]);
  });

  test("the server rejects consent that is not exactly true", async ({ page }) => {
    // Tamper with the Server Action request after the browser's own check has passed.
    await page.route("**/signup**", async (route) => {
      const request = route.request();
      if (request.method() === "POST" && request.headers()["next-action"]) {
        const body = request.postData() ?? "";
        expect(body).toContain('"consent":true');
        return route.continue({ postData: body.replace('"consent":true', '"consent":"true"') });
      }
      return route.continue();
    });
    const email = `tampered-${Date.now()}@example.com`;
    await page.goto("/signup");
    await fillSignUp(page, email);
    await page.getByRole("checkbox", { name: CONSENT_LABEL }).check();
    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page.getByText("Please tick the box to accept")).toBeVisible();
    await expect(page.getByText("Check your email")).toHaveCount(0);
    expect(await consentRows(idForEmail(email))).toEqual([]);
  });

  test("records consent against the new account, then asks to check email", async ({ page }) => {
    const email = `new-${Date.now()}@example.com`;
    await page.goto("/signup");
    await fillSignUp(page, email);
    await page.getByRole("checkbox", { name: CONSENT_LABEL }).check();
    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page.getByText("Check your email")).toBeVisible();
    expect(await consentRows(idForEmail(email))).toEqual([
      {
        action: "granted",
        source: "signup",
        terms_version: TERMS_VERSION,
        privacy_version: PRIVACY_VERSION,
      },
    ]);
  });

  test("an already-registered email gets the same answer and no consent row", async ({ page }) => {
    const email = `existing-${Date.now()}@example.com`;
    await page.goto("/signup");
    await fillSignUp(page, email);
    await page.getByRole("checkbox", { name: CONSENT_LABEL }).check();
    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page.getByText("Check your email")).toBeVisible();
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

  test("a signed-in member without consent is sent to complete-profile from /book", async ({
    page,
    context,
    baseURL,
  }) => {
    await signInAs(context, baseURL, { consent: "none" });
    await page.goto("/book?service=panchakarma");
    await expect(page).toHaveURL(/\/signup\?complete=1&next=%2Fbook%3Fservice%3Dpanchakarma$/);
  });
});

test.describe("gating", () => {
  const booking = () => ({
    service: "ayurveda",
    preferredDate: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10),
    timeWindow: "any",
    consultationType: "in_person",
    contactName: "Test Member",
    contactPhone: "9876543210",
  });
  const message = {
    fullName: "Test Member",
    email: "member@example.com",
    phone: "",
    subject: "General Inquiry",
    message: "Hello, I would like to know more about Panchakarma.",
    website: "",
  };

  for (const consent of ["none", "withdrawn", "outdated"] as const) {
    test(`/api/book and /api/contact return 403 consent_required (${consent})`, async ({
      page,
      context,
      baseURL,
    }) => {
      await signInAs(context, baseURL, { consent });
      const book = await page.request.post("/api/book", { data: booking() });
      expect(book.status()).toBe(403);
      expect((await book.json()).code).toBe("consent_required");
      const contact = await page.request.post("/api/contact", {
        data: message,
        headers: { "x-forwarded-for": `10.7.${Math.floor(Math.random() * 255)}.1` },
      });
      expect(contact.status()).toBe(403);
      expect((await contact.json()).code).toBe("consent_required");
    });
  }

  test("an incomplete profile is refused first (profile_incomplete)", async ({
    page,
    context,
    baseURL,
  }) => {
    await signInAs(context, baseURL, { phone: null });
    const book = await page.request.post("/api/book", { data: booking() });
    expect(book.status()).toBe(403);
    expect((await book.json()).code).toBe("profile_incomplete");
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
      "Consent withdrawn. You can't book or contact us until you accept again.",
    );
    // Still signed in, on the same page.
    await expect(page).toHaveURL(/\/profile$/);
    expect((await consentRows(user.id)).at(-1)).toMatchObject({
      action: "withdrawn",
      source: "profile",
    });
    expect((await profileRow(user.id))?.terms_accepted_at).toBeNull();

    const blocked = await page.request.post("/api/book", {
      data: {
        service: "ayurveda",
        preferredDate: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10),
        timeWindow: "any",
        consultationType: "in_person",
        contactName: "Test Member",
        contactPhone: "9876543210",
      },
    });
    expect(blocked.status()).toBe(403);
    expect((await blocked.json()).code).toBe("consent_required");
    await page.goto("/book");
    await expect(page).toHaveURL(/\/signup\?complete=1&next=%2Fbook$/);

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
    await page.goto("/book");
    await expect(
      page.getByRole("heading", { level: 1, name: "Request a consultation" }),
    ).toBeVisible();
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
        "x-forwarded-for": `10.6.${Math.floor(Math.random() * 255)}.1`,
      });
      await page.goto("/forgot-password");
      await page.getByLabel("Email").fill(email);
      await page.getByRole("button", { name: "Send reset link" }).click();
      await expect(page.getByRole("status")).toContainText(
        "If an account exists for that address, we've sent a link to reset your password.",
      );
    });
  }

  test("reset password without a session shows the expired state", async ({ page }) => {
    await page.goto("/reset-password");
    await expect(page.getByRole("heading", { name: "This link has expired" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Request a new link" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });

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
    test(`${path} shows the draft banner and its version`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      await expect(page.getByRole("note")).toHaveText("Draft: pending legal review. Not final.");
      // The header's "Version" entry (the date can also appear in the body text).
      await expect(page.locator("main dd").filter({ hasText: version }).first()).toHaveText(
        version,
      );
    });
  }
});
