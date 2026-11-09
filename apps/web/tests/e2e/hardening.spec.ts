import { expect, test } from "./support/browser";
import { randomUUID } from "node:crypto";
import { MOCK_SUPABASE_URL, newTestUser, signIn } from "./support/session";
import { profileRow, seedMember, setRole } from "./support/db";
import { TEST_SITE_URL } from "./support/site";
import { TURNSTILE_TOKEN } from "./support/turnstile";

// Low-severity audit fixes: redirect URLs from configuration, unconfirmed sessions as signed out,
// the proxy's /api%2f path, and the cache headers on every /api/availability answer.

test.describe("password-reset link", () => {
  // The browser's Origin here is http://localhost:3100 and the configured site URL is
  // https://ayurshuddhi.test (playwright.config.ts): the link must carry the second.
  test("is built from the configured site URL, not from the request's Origin or host", async ({
    page,
  }) => {
    // Sign-ups and reset emails are limited per IP: this test has its own.
    await page.setExtraHTTPHeaders({
      "x-real-ip": `10.9.${Math.floor(Math.random() * 255)}.1`,
    });
    const email = `hdr-${randomUUID().slice(0, 8)}@example.com`;
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText("Check your email").first()).toBeVisible();

    const { urls } = await (await fetch(`${MOCK_SUPABASE_URL}/__urls-seen`)).json();
    const recover = (urls as string[]).filter((url) => url.startsWith("/auth/v1/recover")).at(-1);
    const redirectTo = new URL(recover ?? "", "http://x").searchParams.get("redirect_to");
    expect(redirectTo).toBe(`${TEST_SITE_URL}/auth/callback?next=%2Freset-password`);
  });
});

test.describe("a session whose email was never confirmed is signed out", () => {
  test("/api/me, /profile and /api/contact refuse it, and no profile row is created", async ({
    page,
    context,
    baseURL,
  }) => {
    const user = newTestUser({ emailConfirmed: false });
    await signIn(context, baseURL!, user);

    const me = await page.request.get("/api/me");
    expect(await me.json()).toEqual({ user: null });

    await page.goto("/profile");
    await expect(page).toHaveURL(/\/login\?next=%2Fprofile$/);

    const contact = await page.request.post("/api/contact", {
      data: {
        fullName: "Test Member",
        email: `member-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`,
        phone: "",
        subject: "General Inquiry",
        message: "Hello, I would like to know more about Panchakarma.",
        website: "",
        turnstileToken: TURNSTILE_TOKEN,
      },
      headers: { "x-real-ip": `10.9.${Math.floor(Math.random() * 255)}.2` },
    });
    expect(contact.status()).toBe(401);

    // Nothing above made a profile for an address nobody has proven they own.
    expect(await profileRow(user.id)).toBeUndefined();
  });

  test("an admin whose email is unconfirmed gets no /admin", async ({ page, context, baseURL }) => {
    const user = newTestUser({ emailConfirmed: false });
    await seedMember(user);
    await setRole(user.id, "admin");
    await signIn(context, baseURL!, user);
    const response = await page.goto("/admin");
    expect(response?.status()).toBe(404);
  });
});

test.describe("/api%2f paths", () => {
  for (const path of ["/api%2favailability", "/api%2Favailability/days", "/api%2fme"]) {
    test(`${path} is a 404, not a 500`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(404);
    });
  }
});

test.describe("/api/availability is never cached, whatever the answer", () => {
  for (const path of ["/api/availability", "/api/availability/days"]) {
    test(`${path}: 400, 405 and OPTIONS carry no-store`, async ({ request }) => {
      const bad = await request.get(`${path}?practitionerId=nope`);
      expect(bad.status()).toBe(400);
      expect(bad.headers()["cache-control"]).toBe("no-store");

      const wrongMethod = await request.post(path, { data: {} });
      expect(wrongMethod.status()).toBe(405);
      expect(wrongMethod.headers()["cache-control"]).toBe("no-store");
      expect(wrongMethod.headers()["allow"]).toBe("GET, OPTIONS");

      const options = await request.fetch(path, { method: "OPTIONS" });
      expect(options.status()).toBe(204);
      expect(options.headers()["cache-control"]).toBe("no-store");
    });
  }
});
