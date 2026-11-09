import { expect, test, type BrowserContext, type Page } from "./support/browser";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import ts from "typescript";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";
import {
  bookingById,
  seedBookableService,
  seedBookingRow,
  seedContactMessage,
  seedMember,
  setRole,
} from "./support/db";
import { MOCK_SUPABASE_URL, newTestUser, signIn, type TestUser } from "./support/session";
import { ADMIN_MFA_OFF_URL, ADMIN_MFA_ON_URL, ADMIN_URL } from "./support/turnstile";

// The admin app's access rules, checked on every route. Runs in the "admin" Playwright project,
// against apps/admin on :3200 (playwright.config.ts) with the Supabase mock (support/) answering
// for Supabase Auth, aal levels included. Nothing reaches a real service.

const ADMIN_SRC = join(process.cwd(), "..", "admin", "src");
const APP_DIR = join(ADMIN_SRC, "app");

/** Pages and route handlers that must work without an admin session (each one is its own gate). */
const PUBLIC_ROUTES = ["/login", "/auth/callback", "/mfa", "/robots.txt"];

/** Every protected route and a concrete URL for it (dynamic ones need a row to exist). */
const PROTECTED_ROUTES: Record<string, (seed: Seed) => string> = {
  "/": () => "/",
  "/analytics": () => "/analytics",
  "/bookings": () => "/bookings",
  "/bookings/[id]": (seed) => `/bookings/${seed.bookingId}`,
  "/messages": () => "/messages",
  "/messages/[id]": (seed) => `/messages/${seed.messageId}`,
  "/bookings/today/print": () => "/bookings/today/print",
};

type Seed = { bookingId: string; messageId: string };
type Role = "signed_out" | "unconfirmed_admin" | "patient" | "admin_aal1" | "admin_aal2";

/** Route patterns found on disk: page.tsx, route.ts and robots.ts, route groups "(x)" removed. */
function discoverRoutes(): string[] {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        walk(full);
        continue;
      }
      if (!/^(page\.tsx|route\.ts|robots\.ts|sitemap\.ts)$/.test(name)) continue;
      const segments = relative(APP_DIR, dir)
        .split(sep)
        .filter((segment) => segment && !/^\(.*\)$/.test(segment));
      const base = `/${segments.join("/")}`;
      const route =
        name === "robots.ts" ? "/robots.txt" : name === "sitemap.ts" ? "/sitemap.xml" : base;
      found.push(route);
    }
  };
  walk(APP_DIR);
  return [...new Set(found)].sort();
}

/** Every page.tsx and route.ts under apps/admin/src/app. */
function discoverFiles(): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/^(page\.tsx|route\.ts)$/.test(name)) files.push(full);
    }
  };
  walk(APP_DIR);
  return files;
}

async function seedData(): Promise<Seed> {
  const service = await seedBookableService();
  const booking = await seedBookingRow(service, {
    startsAt: new Date(`${addDays(clinicToday(), 1)}T11:00:00+05:30`),
  });
  const message = await seedContactMessage();
  return { bookingId: booking.id, messageId: message.id };
}

/** Puts the browser in the given state on the admin origin. */
async function become(context: BrowserContext, role: Role) {
  if (role === "signed_out") return;
  const user: TestUser = {
    ...newTestUser(),
    aal: role === "admin_aal2" ? "aal2" : "aal1",
    emailConfirmed: role !== "unconfirmed_admin",
  };
  await seedMember(user);
  if (role !== "patient") await setRole(user.id, "admin");
  await signIn(context, ADMIN_URL, user);
  return user;
}

async function visit(page: Page, path: string, base = ADMIN_URL) {
  const response = await page.goto(`${base}${path}`);
  return { status: response?.status() ?? 0, url: new URL(page.url()) };
}

test.describe("every route is in the matrix or the public list", () => {
  test("no page or route handler escapes the access tests", () => {
    const discovered = discoverRoutes();
    const known = [...Object.keys(PROTECTED_ROUTES), ...PUBLIC_ROUTES].sort();
    const unlisted = discovered.filter((route) => !known.includes(route));
    expect(
      unlisted,
      `new routes need a row in PROTECTED_ROUTES (or a reason to be public)`,
    ).toEqual([]);
    // Every page and route handler caps its running time: a hang fails in 30 s, not in 300.
    const missing = discoverFiles().filter(
      (file) => !/export const maxDuration = 30;/.test(readFileSync(file, "utf8")),
    );
    expect(
      missing,
      "export const maxDuration = 30; (statically readable) in every page.tsx and route.ts",
    ).toEqual([]);
    // And the other way: a stale row would silently test nothing.
    expect(known.filter((route) => !discovered.includes(route))).toEqual([]);
  });
});

test.describe("route x role", () => {
  for (const [route, concrete] of Object.entries(PROTECTED_ROUTES)) {
    test(`${route}: signed out goes to /login`, async ({ page, context }) => {
      await become(context, "signed_out");
      const { url } = await visit(page, concrete(await seedData()));
      expect(url.pathname).toBe("/login");
    });

    test(`${route}: an admin with an unconfirmed email is signed out`, async ({
      page,
      context,
    }) => {
      await become(context, "unconfirmed_admin");
      const { url } = await visit(page, concrete(await seedData()));
      expect(url.pathname).toBe("/login");
    });

    test(`${route}: a signed-in patient gets the 403 page and no data`, async ({
      page,
      context,
    }) => {
      await become(context, "patient");
      const seed = await seedData();
      const { status, url } = await visit(page, concrete(seed));
      // Not an admin: the app answers 403 (a page with a sign-out button), never the content.
      expect(status).toBe(403);
      expect(url.pathname).toBe(concrete(seed));
      const text = await page.locator("body").innerText();
      expect(text).toContain("You don't have access");
      expect(text).not.toContain("Contact Person");
    });

    test(`${route}: an admin at aal1 is sent to /mfa`, async ({ page, context }) => {
      await become(context, "admin_aal1");
      const { url } = await visit(page, concrete(await seedData()));
      expect(url.pathname).toBe("/mfa");
    });

    test(`${route}: an admin at aal2 gets the page`, async ({ page, context }) => {
      await become(context, "admin_aal2");
      const seed = await seedData();
      const { status, url } = await visit(page, concrete(seed));
      expect(status).toBe(200);
      expect(url.pathname).toBe(concrete(seed));
    });
  }

  test("/mfa: signed out goes to /login, a patient gets a 404, an aal2 admin moves on", async ({
    page,
    context,
  }) => {
    expect((await visit(page, "/mfa")).url.pathname).toBe("/login");
    await become(context, "patient");
    expect((await visit(page, "/mfa")).status).toBe(404);
    await context.clearCookies();
    await become(context, "admin_aal2");
    expect((await visit(page, "/mfa")).url.pathname).toBe("/");
  });

  test("an unknown id shows the not-found page for an aal2 admin, not an error", async ({
    page,
    context,
  }) => {
    await become(context, "admin_aal2");
    const missing = "00000000-0000-4000-8000-000000000000";
    // The pages stream behind a loading skeleton (loading.tsx), so the status line is sent before
    // the lookup finishes: a missing row is the not-found page with a 200, the same as a real one.
    for (const path of [`/bookings/${missing}`, `/messages/${missing}`, "/bookings/not-a-uuid"]) {
      const { status } = await visit(page, path);
      expect(status, path).toBeLessThan(500);
      await expect(page.getByRole("heading", { level: 1 }), path).toContainText(
        "can't find that page",
      );
    }
  });
});

test.describe("server actions", () => {
  test("every action except sign-in and sign-out checks the admin in its first statements", () => {
    const EXEMPT = new Set(["signInWithPasswordAction", "signInWithGoogleAction", "signOutAction"]);
    // The authenticator actions are how a session reaches aal2, so they cannot require it; they
    // check for a signed-in admin themselves (isAdminSession -> getAdminState).
    const GUARDS: Record<string, RegExp> = {
      "mfa.ts": /\bisAdminSession\(/,
      default: /\b(requireAdmin|requireAdminForAction)\(/,
    };
    const dir = join(ADMIN_SRC, "backend", "actions");
    const checked: string[] = [];
    for (const file of readdirSync(dir).filter((name) => name.endsWith(".ts"))) {
      const source = ts.createSourceFile(
        file,
        readFileSync(join(dir, file), "utf8"),
        ts.ScriptTarget.Latest,
        true,
      );
      for (const node of source.statements) {
        if (!ts.isFunctionDeclaration(node) || !node.name || !node.body) continue;
        if (!node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
        if (EXEMPT.has(node.name.text)) continue;
        const firstStatements = node.body.statements
          .slice(0, 3)
          .map((statement) => statement.getText(source))
          .join("\n");
        const guard = GUARDS[file] ?? GUARDS.default;
        expect(firstStatements, `${file}: ${node.name.text} must check the admin first`).toMatch(
          guard,
        );
        checked.push(`${file}:${node.name.text}`);
      }
    }
    // The write actions are in there: this cannot pass by finding nothing.
    expect(checked).toEqual(
      expect.arrayContaining([
        "bookings.ts:updateBookingStatusAction",
        "bookings.ts:markMessageHandledAction",
        "mfa.ts:startEnrollmentAction",
      ]),
    );
  });
});

test.describe("headers", () => {
  const expectPrivate = (headers: Record<string, string>, label: string) => {
    expect(headers["cache-control"], label).toContain("no-store");
    expect(headers["x-robots-tag"], label).toContain("noindex");
    expect(headers["content-security-policy"], label).toContain("frame-ancestors 'none'");
    expect(headers["x-frame-options"], label).toBe("DENY");
    expect(headers["x-content-type-options"], label).toBe("nosniff");
    expect(headers["referrer-policy"], label).toBe("no-referrer");
  };

  test("every response an admin gets is private, uncached and unframeable", async ({ context }) => {
    await become(context, "admin_aal2");
    const seed = await seedData();
    for (const concrete of Object.values(PROTECTED_ROUTES)) {
      const path = concrete(seed);
      const response = await context.request.get(`${ADMIN_URL}${path}`, { maxRedirects: 0 });
      expect(response.status(), path).toBe(200);
      expectPrivate(response.headers(), path);
    }
  });

  test("so are the redirects, the sign-in page, the 404 and robots.txt", async ({ context }) => {
    for (const path of ["/", "/bookings", "/login", "/mfa", "/no/such/page", "/robots.txt"]) {
      const response = await context.request.get(`${ADMIN_URL}${path}`, { maxRedirects: 0 });
      expectPrivate(response.headers(), path);
    }
  });

  test("robots.txt disallows everything", async ({ request }) => {
    const body = await (await request.get(`${ADMIN_URL}/robots.txt`)).text();
    expect(body).toMatch(/User-Agent: \*/i);
    expect(body).toMatch(/Disallow: \/\s*$/m);
    expect(body).not.toMatch(/^(Allow|Sitemap):/im);
  });
});

const BANNER = "Two-factor sign-in is switched off.";

test.describe("two-factor required (flag unset, and set to 1)", () => {
  test("no banner, and an aal2 admin gets the pages", async ({ page, context }) => {
    await become(context, "admin_aal2");
    for (const base of [ADMIN_URL, ADMIN_MFA_ON_URL]) {
      const { status } = await visit(page, "/", base);
      expect(status, base).toBe(200);
      await expect(page.getByText(BANNER), base).toHaveCount(0);
    }
  });

  test("an aal1 admin is sent to /mfa with the flag set to 1, as when it is unset", async ({
    page,
    context,
  }) => {
    await become(context, "admin_aal1");
    for (const concrete of Object.values(PROTECTED_ROUTES)) {
      const path = concrete(await seedData());
      expect((await visit(page, path, ADMIN_MFA_ON_URL)).url.pathname, path).toBe("/mfa");
    }
  });
});

test.describe("two-factor switched off (ADMIN_MFA_REQUIRED=0)", () => {
  const at = (path: string) => `${ADMIN_MFA_OFF_URL}${path}`;

  for (const [route, concrete] of Object.entries(PROTECTED_ROUTES)) {
    test(`${route}: an admin with only a password gets the page, with the banner`, async ({
      page,
      context,
    }) => {
      await become(context, "admin_aal1");
      const seed = await seedData();
      const { status, url } = await visit(page, concrete(seed), ADMIN_MFA_OFF_URL);
      expect(status).toBe(200);
      expect(url.pathname).toBe(concrete(seed));
      await expect(page.getByText(BANNER)).toBeVisible();
    });

    test(`${route}: every other check still holds`, async ({ page, context }) => {
      const seed = await seedData();
      const path = concrete(seed);

      expect((await visit(page, path, ADMIN_MFA_OFF_URL)).url.pathname).toBe("/login");

      await become(context, "unconfirmed_admin");
      expect((await visit(page, path, ADMIN_MFA_OFF_URL)).url.pathname).toBe("/login");

      await context.clearCookies();
      await become(context, "patient");
      const denied = await visit(page, path, ADMIN_MFA_OFF_URL);
      expect(denied.status).toBe(403);
      expect(await page.locator("body").innerText()).not.toContain("Contact Person");
    });
  }

  test("the banner is plain text with no way to dismiss it", async ({ page, context }) => {
    await become(context, "admin_aal2");
    await visit(page, "/", ADMIN_MFA_OFF_URL);
    const banner = page.getByRole("note").filter({ hasText: BANNER });
    await expect(banner).toBeVisible();
    await expect(banner.getByRole("button")).toHaveCount(0);
  });

  test("an admin who enrolled a factor and signs in with a password alone simply continues", async ({
    page,
    context,
  }) => {
    const admin = (await become(context, "admin_aal1"))!;
    await fetch(`${MOCK_SUPABASE_URL}/__mfa-seed?user=${admin.id}&status=verified`);
    const { status, url } = await visit(page, "/bookings", ADMIN_MFA_OFF_URL);
    expect(status).toBe(200);
    expect(url.pathname).toBe("/bookings");
  });

  test("/mfa is still there and optional: nobody is sent to it, an admin can enrol", async ({
    page,
    context,
  }) => {
    await become(context, "admin_aal1");
    await visit(page, "/", ADMIN_MFA_OFF_URL);
    expect(new URL(page.url()).pathname).toBe("/");
    await visit(page, "/mfa", ADMIN_MFA_OFF_URL);
    await expect(page.getByRole("button", { name: "Set up authenticator app" })).toBeVisible();
    // Enrolling still works end to end.
    await page.getByRole("button", { name: "Set up authenticator app" }).click();
    await page.getByLabel("6-digit code").fill("123456");
    await page.getByRole("button", { name: "Verify" }).click();
    await expect(page).toHaveURL(at("/"));
  });

  test("a patient and a signed-out visitor still cannot reach /mfa", async ({ page, context }) => {
    expect((await visit(page, "/mfa", ADMIN_MFA_OFF_URL)).url.pathname).toBe("/login");
    await become(context, "patient");
    expect((await visit(page, "/mfa", ADMIN_MFA_OFF_URL)).status).toBe(404);
  });

  test("the write actions work at aal1 and still check the admin", async ({ page, context }) => {
    await become(context, "admin_aal1");
    const seed = await seedData();
    await visit(page, `/bookings/${seed.bookingId}`, ADMIN_MFA_OFF_URL);
    await page.getByRole("button", { name: "Mark completed" }).click();
    await expect(page.getByRole("button", { name: "Mark completed" })).toHaveCount(0);
    expect((await bookingById(seed.bookingId)).status).toBe("completed");
  });

  test("responses stay private and uncached", async ({ context }) => {
    await become(context, "admin_aal1");
    const response = await context.request.get(at("/bookings"), { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(response.headers()["x-robots-tag"]).toContain("noindex");
  });
});

test.describe("caching: pages are never cached, static assets keep Next's own long caching", () => {
  test("a hashed /_next/static file is immutable, not no-store, but still unframeable and noindex", async ({
    request,
  }) => {
    const html = await (await request.get(`${ADMIN_URL}/login`)).text();
    const chunk = html.match(/\/_next\/static\/[^"'\s]+\.js/)?.[0];
    expect(chunk, "a script on the sign-in page").toBeTruthy();
    const response = await request.get(`${ADMIN_URL}${chunk}`);
    expect(response.status()).toBe(200);
    const headers = response.headers();
    expect(headers["cache-control"]).toContain("immutable");
    expect(headers["cache-control"]).not.toContain("no-store");
    // The security headers are on every response, static files too.
    expect(headers["x-robots-tag"]).toContain("noindex");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("no-referrer");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  });

  test("a Server Action response is no-store too", async ({ request }) => {
    const response = await request.post(`${ADMIN_URL}/login`, {
      headers: { "next-action": "0".repeat(40), "content-type": "text/plain;charset=UTF-8" },
      data: "[]",
    });
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(response.headers()["x-robots-tag"]).toContain("noindex");
  });
});
