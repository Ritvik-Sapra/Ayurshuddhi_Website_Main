import { expect, test } from "./support/browser";

test("initial member lookup survives navigation to another public page", async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requests = 0;
  await page.route("**/api/me", async (route) => {
    requests++;
    await pending;
    await route.fulfill({ json: { user: null } });
  });
  try {
    await page.goto("/services");
    await expect.poll(() => requests).toBe(1);
    await page.getByRole("button", { name: "Open menu", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Site menu" })
      .getByRole("link", { name: "Contact", exact: true })
      .click();
    await expect(page).toHaveURL(/\/contact$/);
    const response = page.waitForResponse("**/api/me");
    release();
    await response;
    const field = page.getByLabel("Full Name", { exact: true });
    await expect(async () => {
      await field.focus();
      await expect(field).not.toBeFocused();
    }).toPass();
    expect(requests).toBe(1);
  } finally {
    release();
  }
});

test("member changes refresh eligibility on a public page", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/me", (route) => {
    requests++;
    return route.fulfill({
      json:
        requests === 1
          ? { user: null }
          : {
              fullName: "Updated Member",
              email: "member@example.com",
              avatarUrl: null,
              eligibility: "usable",
            },
    });
  });
  const initial = page.waitForResponse("**/api/me");
  await page.goto("/contact");
  await initial;
  const refreshed = page.waitForResponse("**/api/me");
  await page.evaluate(() => window.dispatchEvent(new Event("member:changed")));
  await refreshed;
  const field = page.getByLabel("Full Name", { exact: true });
  await expect(async () => {
    await field.focus();
    await expect(field).toBeFocused();
  }).toPass();
  expect(requests).toBe(2);
});
