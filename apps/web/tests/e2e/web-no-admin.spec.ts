import { expect, test } from "./support/browser";
import { seedMember, setRole } from "./support/db";
import { newTestUser, signIn } from "./support/session";

// The staff panel lives in its own app (apps/admin). The website has no /admin any more: it is a
// plain 404 for everyone, an admin included, and no public file points at it.

test.describe("the website has no /admin", () => {
  for (const path of ["/admin", "/admin/", "/admin?date=2026-10-26", "/admin/bookings"]) {
    test(`${path} is a 404 when signed out`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
    });
  }

  test("/admin is a 404 for a signed-in admin, too", async ({ page, context, baseURL }) => {
    const admin = newTestUser();
    await seedMember(admin);
    await setRole(admin.id, "admin");
    await signIn(context, baseURL!, admin);
    const response = await page.goto("/admin");
    expect(response?.status()).toBe(404);
  });

  test("the sitemap, robots.txt and home page do not mention it", async ({ request }) => {
    for (const path of ["/sitemap.xml", "/robots.txt", "/"]) {
      const body = await (await request.get(path)).text();
      expect(body, path).not.toMatch(/\/admin\b/);
    }
  });
});
