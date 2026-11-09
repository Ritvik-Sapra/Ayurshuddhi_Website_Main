import { expect, test, type BrowserContext } from "./support/browser";
import { seedFaultAdmin, seedMember, setRole } from "./support/db";
import { newTestUser, signIn, type TestUser } from "./support/session";
import {
  ADMIN_DB_FAULT_URL,
  ADMIN_DB_STALLED_URL,
  ADMIN_URL,
  ADMIN_VERCEL_429_URL,
  ADMIN_VERCEL_HANG_URL,
} from "./support/turnstile";

// How the admin app behaves at its edges: who is sent where (and never in a loop), what a stale
// session does, and what happens when the database, Supabase or Vercel stalls or fails. Same build,
// started on several ports with different environments (playwright.config.ts); Supabase Auth, the
// Vercel API and a stalled database are all stand-ins (support/mock-supabase.mjs). Nothing hits a
// real service. "Finishes" always means the whole response body arrived: a section or guard that
// waits forever would leave this request open.

type Role = "signed_out" | "patient" | "admin_aal1" | "admin_aal2";
const FINISH_WITHIN_MS = 10_000;

async function become(context: BrowserContext, role: Role): Promise<TestUser | undefined> {
  if (role === "signed_out") return undefined;
  const user: TestUser = { ...newTestUser(), aal: role === "admin_aal2" ? "aal2" : "aal1" };
  await seedMember(user);
  if (role !== "patient") await setRole(user.id, "admin");
  await signIn(context, ADMIN_URL, user);
  return user;
}

/** GET without following redirects, reading the whole body, and how long that took. */
async function get(context: BrowserContext, url: string) {
  const start = Date.now();
  const response = await context.request.get(url, { maxRedirects: 0, timeout: 20_000 });
  const body = await response.text();
  return { response, body, ms: Date.now() - start, location: response.headers()["location"] };
}

test.describe("who is sent where", () => {
  test("no session: / goes to /login at once, a deep link keeps its place as `next`", async ({
    context,
  }) => {
    const home = await get(context, `${ADMIN_URL}/`);
    expect(home.response.status()).toBe(307);
    expect(
      new URL(home.location!, ADMIN_URL).pathname + new URL(home.location!, ADMIN_URL).search,
    ).toBe("/login");
    expect(home.ms).toBeLessThan(2_000);

    const deep = await get(context, `${ADMIN_URL}/bookings?when=past`);
    expect(deep.response.status()).toBe(307);
    const target = new URL(deep.location!, ADMIN_URL);
    expect(target.pathname).toBe("/login");
    expect(target.searchParams.get("next")).toBe("/bookings?when=past");
  });

  test("a verified admin gets the dashboard at /", async ({ context }) => {
    await become(context, "admin_aal2");
    const home = await get(context, `${ADMIN_URL}/`);
    expect(home.response.status()).toBe(200);
    expect(home.body).toMatch(/Good (morning|afternoon|evening)/);
  });

  test("a signed-in non-admin gets the 403 page at / and is never redirected", async ({
    context,
  }) => {
    await become(context, "patient");
    const home = await get(context, `${ADMIN_URL}/`);
    expect(home.response.status()).toBe(403);
    expect(home.location).toBeUndefined();
    expect(home.body).toMatch(/You don(&#x27;|')t have access/);
  });

  test("/login with an admin session goes on to a safe `next`, else to /", async ({ context }) => {
    await become(context, "admin_aal2");
    const location = async (next: string) => {
      const result = await get(context, `${ADMIN_URL}/login?next=${encodeURIComponent(next)}`);
      expect(result.response.status(), next).toBe(307);
      const target = new URL(result.location!, ADMIN_URL);
      expect(target.origin, next).toBe(ADMIN_URL);
      return target.pathname + target.search;
    };
    expect(await location("/bookings?when=past")).toBe("/bookings?when=past");
    expect(await location("/")).toBe("/");
    // Not same-origin relative paths, or pages that would send the visitor straight back here.
    for (const next of [
      "//evil.example/x",
      "https://evil.example",
      "/\\evil.example",
      "/login",
      "/login?next=/x",
      "/mfa",
      "/auth/callback",
    ]) {
      expect(await location(next), next).toBe("/");
    }
  });

  test("/login with a non-admin session says so, offers sign-out and never redirects", async ({
    context,
  }) => {
    await become(context, "patient");
    const login = await get(context, `${ADMIN_URL}/login?next=/bookings`);
    expect(login.response.status()).toBe(200);
    expect(login.location).toBeUndefined();
    expect(login.body).toContain("This account is not an admin");
    expect(login.body).toMatch(/<button[^>]*>Sign out<\/button>/);
  });

  test("no redirect can loop: every role and start page ends in at most 3 redirects", async ({
    context,
  }) => {
    for (const role of ["signed_out", "patient", "admin_aal1", "admin_aal2"] as const) {
      await context.clearCookies();
      await become(context, role);
      for (const start of [
        "/",
        "/login",
        "/bookings",
        "/mfa",
        "/login?next=/login",
        "/mfa?next=/mfa",
      ]) {
        let url = `${ADMIN_URL}${start}`;
        let redirects = 0;
        for (;;) {
          const step = await get(context, url);
          if (step.response.status() < 300 || step.response.status() >= 400) break;
          redirects += 1;
          expect(redirects, `${role} ${start} -> ${url}`).toBeLessThanOrEqual(3);
          url = new URL(step.location!, url).toString();
        }
      }
    }
  });
});

test.describe("a stale session", () => {
  test("an expired token with a dead refresh token clears the cookies and goes to /login, never hangs", async ({
    context,
  }) => {
    const user: TestUser = { ...newTestUser(), expired: true };
    await seedMember(user);
    await setRole(user.id, "admin");
    await signIn(context, ADMIN_URL, user);
    const home = await get(context, `${ADMIN_URL}/`);
    expect(home.response.status()).toBe(307);
    expect(new URL(home.location!, ADMIN_URL).pathname).toBe("/login");
    expect(home.ms).toBeLessThan(FINISH_WITHIN_MS);
    const cleared = home.response
      .headersArray()
      .filter(({ name }) => name.toLowerCase() === "set-cookie");
    expect(cleared.some(({ value }) => /^sb-[^=]+-auth-token=;/.test(value))).toBe(true);
  });

  test("a garbled session cookie is treated as signed out", async ({ context }) => {
    await context.addCookies([
      { name: "sb-localhost-auth-token", value: "base64-not-a-session", url: ADMIN_URL },
    ]);
    for (const path of ["/", "/bookings", "/analytics"]) {
      const result = await get(context, `${ADMIN_URL}${path}`);
      expect(result.response.status(), path).toBe(307);
      expect(new URL(result.location!, ADMIN_URL).pathname, path).toBe("/login");
      expect(result.ms, path).toBeLessThan(FINISH_WITHIN_MS);
    }
    // /login itself still opens (and does not bounce).
    const login = await get(context, `${ADMIN_URL}/login`);
    expect(login.response.status()).toBe(200);
  });
});

test.describe("the Vercel numbers", () => {
  test("a working Vercel shows its numbers on / and /analytics", async ({ context }) => {
    await become(context, "admin_aal2");
    const home = await get(context, `${ADMIN_URL}/`);
    expect(home.response.status()).toBe(200);
    expect(home.body).toContain("45"); // visitors from the mock
    expect(home.body).not.toContain("can&#x27;t be loaded");
    const analytics = await get(context, `${ADMIN_URL}/analytics`);
    expect(analytics.response.status()).toBe(200);
    expect(analytics.body).toContain("People visiting the website");
    expect(analytics.body).not.toContain("These numbers can&#x27;t be loaded");
  });

  test("a burst of parallel page views all finish (no request waits on another)", async ({
    context,
  }) => {
    await become(context, "admin_aal2");
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, index) =>
        get(context, `${ADMIN_URL}${index % 2 ? "/analytics" : "/"}`),
      ),
    );
    for (const result of results) {
      expect(result.response.status()).toBe(200);
      expect(result.ms).toBeLessThan(FINISH_WITHIN_MS);
    }
  });

  test("a Vercel that never answers: / and /analytics still finish, the rest renders, the numbers say why", async ({
    context,
  }) => {
    await become(context, "admin_aal2");
    const home = await get(context, `${ADMIN_VERCEL_HANG_URL}/`);
    expect(home.response.status()).toBe(200);
    expect(home.ms).toBeLessThan(FINISH_WITHIN_MS);
    expect(home.body).toMatch(/Good (morning|afternoon|evening)/);
    expect(home.body).toContain("Visits today"); // the database tiles are there
    expect(home.body).toContain("can&#x27;t be loaded right now"); // the visitors tile's message

    const analytics = await get(context, `${ADMIN_VERCEL_HANG_URL}/analytics`);
    expect(analytics.response.status()).toBe(200);
    expect(analytics.ms).toBeLessThan(FINISH_WITHIN_MS);
    expect(analytics.body).toContain("Accounts"); // our own database cards
    expect(analytics.body).toContain("can&#x27;t be loaded right now");
  });

  test("a rate-limited Vercel says so", async ({ context }) => {
    await become(context, "admin_aal2");
    const analytics = await get(context, `${ADMIN_VERCEL_429_URL}/analytics`);
    expect(analytics.response.status()).toBe(200);
    expect(analytics.body).toContain("Vercel rate limit, try again shortly.");
  });
});

test.describe("the database", () => {
  test("a database that stalls: the guard gives up in 5 s with a clear message, and the request ends", async ({
    context,
  }) => {
    await become(context, "admin_aal2");
    const home = await get(context, `${ADMIN_DB_STALLED_URL}/`);
    expect(home.response.status()).toBe(200);
    expect(home.ms).toBeGreaterThan(3_000); // it did wait for the database first
    expect(home.ms).toBeLessThan(FINISH_WITHIN_MS);
    expect(home.body).toContain("can&#x27;t reach its database");
    expect(home.body).not.toContain("Visits today");
  });

  test("with the database stalled, a visitor without a session still gets /login at once", async ({
    context,
  }) => {
    const home = await get(context, `${ADMIN_DB_STALLED_URL}/`);
    expect(home.response.status()).toBe(307);
    expect(home.ms).toBeLessThan(2_000);
    const login = await get(context, `${ADMIN_DB_STALLED_URL}/login`);
    expect(login.response.status()).toBe(200);
    expect(login.ms).toBeLessThan(2_000);
  });

  test("failing queries: / still finishes, each part says so on its own, header and tabs stay", async ({
    page,
    context,
  }) => {
    const admin: TestUser = { ...newTestUser(), aal: "aal2" };
    await seedMember(admin);
    await seedFaultAdmin(admin);
    await signIn(context, ADMIN_DB_FAULT_URL, admin);

    const response = await page.goto(`${ADMIN_DB_FAULT_URL}/`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /Good (morning|afternoon|evening)/,
    );
    // Three parts, each with its own short message.
    await expect(page.getByText("can't be loaded right now")).toHaveCount(3);
    await expect(page.getByRole("link", { name: "Bookings" }).first()).toBeVisible();
  });

  test("a page that throws keeps the header and tabs, with a way to retry", async ({
    page,
    context,
  }) => {
    const admin: TestUser = { ...newTestUser(), aal: "aal2" };
    await seedMember(admin);
    await seedFaultAdmin(admin);
    await signIn(context, ADMIN_DB_FAULT_URL, admin);

    await page.goto(`${ADMIN_DB_FAULT_URL}/bookings`);
    await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    // The shell around the page is still there: tabs and the account menu.
    await expect(page.getByRole("link", { name: "Messages" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Account menu/ })).toBeVisible();
  });
});
