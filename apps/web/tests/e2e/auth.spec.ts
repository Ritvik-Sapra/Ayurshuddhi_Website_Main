import { TEST_SITE_URL } from "./support/site";
import { expect, test, type Page } from "./support/browser";
import { safeNextPath } from "@ayurshuddhi/shared/safeNextPath";
import { TURNSTILE_TOKEN } from "./support/turnstile";

// The web server talks to a local Supabase Auth mock (see playwright.config.ts), and every
// browser request to Supabase Auth is fulfilled here, so nothing in this file reaches a real project.
test.beforeEach(async ({ page }) => {
  await page.route("**/auth/v1/**", (route) =>
    route.fulfill({ status: 400, json: { code: 400, error_code: "unexpected", msg: "mocked" } }),
  );
});

const member = {
  fullName: "Priya Sharma",
  email: "priya@example.com",
  avatarUrl: null,
  profileComplete: true,
  hasConsent: true,
  eligibility: "usable",
};

/** Stands in for GET /api/me: a signed-in member, or null for logged out (`{ user: null }`). */
async function mockMe(page: Page, body: typeof member | null) {
  await page.route("**/api/me", (route) => route.fulfill({ json: body ?? { user: null } }));
}

test.describe("safeNextPath", () => {
  for (const next of ["/profile", "/ayurveda#book", "/blogs?x=1"]) {
    test(`keeps ${next}`, () => expect(safeNextPath(next)).toBe(next));
  }
  for (const next of [
    null,
    "",
    "profile",
    "//evil.com",
    "/\\evil.com",
    "/\t/evil.com",
    "/ /evil.com",
    "https://evil.com",
    "javascript:alert(1)",
  ]) {
    test(`rejects ${JSON.stringify(next)}`, () => expect(safeNextPath(next)).toBe("/profile"));
  }
});

test.describe("auth routes", () => {
  test("the profile redirects to log in without a session", async ({ page }) => {
    await page.goto("/profile");
    await expect(page).toHaveURL(/\/login\?next=%2Fprofile$/);
  });

  test("the callback without a code sends people to the error state", async ({ page }) => {
    await page.goto("/auth/callback?next=//evil.com");
    await expect(page).toHaveURL(/\/login\?error=auth$/);
    await expect(page.getByText("We couldn't sign you in").first()).toBeVisible();
  });

  test("Continue with Google starts the OAuth redirect to our callback", async ({ page }) => {
    await page.goto("/login");
    const authorize = page.waitForRequest(/\/auth\/v1\/authorize/);
    await page.getByRole("button", { name: "Continue with Google" }).click();
    const url = new URL((await authorize).url());
    expect(url.searchParams.get("provider")).toBe("google");
    expect(url.searchParams.get("redirect_to")).toBe(`${TEST_SITE_URL}/auth/callback?next=%2Fprofile`);
  });

  test("a rejected password shows an error and stays on the page", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("test@example.com");
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Log In" }).click();
    await expect(page.getByText("Invalid email or password.")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("account menu", () => {
  test("logged out shows Log in and Create account", async ({ page }) => {
    await mockMe(page, null);
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const menu = page.getByRole("dialog", { name: "Site menu" });
    await expect(menu.getByRole("link", { name: "Log in" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Create account" })).toBeVisible();
  });

  test("logged in shows My profile and Log out instead of Log in and Create account", async ({
    page,
  }) => {
    await mockMe(page, member);
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const menu = page.getByRole("dialog", { name: "Site menu" });
    await expect(menu.getByRole("link", { name: "My profile" })).toHaveAttribute(
      "href",
      "/profile",
    );
    await expect(menu.getByRole("button", { name: "Log out" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Log in" })).toHaveCount(0);
    await expect(menu.getByRole("link", { name: "Create account" })).toHaveCount(0);
  });
});

test.describe("contact gate", () => {
  test("logged out: focusing the form shows the notice and submit sends nothing", async ({
    page,
  }) => {
    await mockMe(page, null);
    let posted = false;
    await page.route("**/api/contact", (route) => {
      posted = true;
      return route.fulfill({ json: { ok: true } });
    });
    await page.goto("/contact");
    await page.getByLabel("Full Name").click();
    const notice = page.getByText("You need to be a registered user to send your details.");
    await expect(notice).toBeVisible();
    await expect(page.getByRole("link", { name: "Log in" }).last()).toHaveAttribute(
      "href",
      "/login?next=%2Fcontact",
    );
    await expect(page.getByRole("link", { name: "Create account" }).last()).toHaveAttribute(
      "href",
      "/signup?next=%2Fcontact",
    );
    await page.getByRole("button", { name: "Send Message" }).click({ force: true });
    expect(posted).toBe(false);
  });

  test("a member with an incomplete profile is sent to finish it", async ({ page }) => {
    await mockMe(page, { ...member, profileComplete: false, eligibility: "profile_incomplete" });
    await page.goto("/contact");
    // Signed out for the server (no real session), so /signup?complete=1 continues to /login.
    await expect(page).toHaveURL(/\/login\?next=%2Fcontact$/);
  });

  test("the API refuses an anonymous message", async ({ request }) => {
    const response = await request.post("/api/contact", {
      headers: { "x-real-ip": "10.8.8.8" },
      data: {
        fullName: "Test Person",
        email: "test@example.com",
        phone: "",
        subject: "General Inquiry",
        message: "Hello, I would like to know more about Panchakarma.",
        website: "",
        turnstileToken: TURNSTILE_TOKEN,
      },
    });
    expect(response.status()).toBe(401);
  });

  test("/api/me is 200 { user: null } and uncached without a session", async ({ request }) => {
    const response = await request.get("/api/me");
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ user: null });
    expect(response.headers()["cache-control"]).toBe("no-store");
  });
});

test.describe("sign up", () => {
  test("finishing a profile needs a session", async ({ page }) => {
    await page.goto("/signup?complete=1&next=/ayurveda");
    await expect(page).toHaveURL(/\/login\?next=%2Fayurveda$/);
  });
});

test.describe("back button", () => {
  test("returns to the previous page of the site", async ({ page }) => {
    await mockMe(page, null);
    await page.goto("/about");
    await page.getByRole("button", { name: "Open menu" }).click();
    await page
      .getByRole("dialog", { name: "Site menu" })
      .getByRole("link", { name: "Log in" })
      .click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole("link", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/about$/);
  });

  for (const path of ["/login", "/signup"]) {
    test(`on a fresh visit to ${path} it goes home instead of leaving the site`, async ({
      page,
    }) => {
      await mockMe(page, null);
      await page.goto(path);
      await page.getByRole("link", { name: "Back" }).click();
      await expect(page).toHaveURL(/\/$/);
    });
  }
});
