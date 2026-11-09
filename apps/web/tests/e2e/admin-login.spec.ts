import { expect, test, type Page } from "./support/browser";
import {
  ADMIN_DB_FAULT_URL,
  ADMIN_FAIL_URL,
  ADMIN_URL,
  TURNSTILE_TOKEN,
} from "./support/turnstile";

// The admin sign-in form verifies its Turnstile token with Cloudflare on the server before any
// credential is tried. Cloudflare's test keys (playwright.config.ts): the widget always passes, the
// first secret accepts any token, the second (the "fail" admin server on :3201) rejects every one.

const BOT_ALERT = (page: Page) => page.getByRole("alert").filter({ hasText: "Bot check failed" });

async function signIn(page: Page, email: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("any-password-1");
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.describe("admin sign-in bot check fails closed", () => {
  test("a token Cloudflare rejects blocks the sign-in", async ({ page }) => {
    await page.goto(`${ADMIN_FAIL_URL}/login`);
    await signIn(page, `login-ok-${Date.now()}@example.com`);
    await expect(BOT_ALERT(page)).toBeVisible();
    await expect(page).toHaveURL(`${ADMIN_FAIL_URL}/login`);
  });

  test("a request with the token stripped is refused", async ({ page }) => {
    await page.goto(`${ADMIN_URL}/login`);
    await expect(page.locator("input[name='turnstileToken']")).toHaveValue(TURNSTILE_TOKEN);
    await page.getByLabel("Email").fill(`login-ok-${Date.now()}@example.com`);
    await page.getByLabel("Password").fill("any-password-1");
    // The widget's token is wiped and the form submitted anyway (the button would be disabled).
    await page.evaluate(() => {
      const form = document.querySelector("form:has(input[name='turnstileToken'])");
      const token = form?.querySelector<HTMLInputElement>("input[name='turnstileToken']");
      if (token) token.value = "";
      (form as HTMLFormElement).requestSubmit();
    });
    await expect(BOT_ALERT(page)).toBeVisible();
  });

  test("the button waits for the check", async ({ page }) => {
    await page.route("**/challenges.cloudflare.com/**", (route) => route.abort());
    await page.goto(`${ADMIN_URL}/login`);
    await expect(page.getByRole("button", { name: "Sign in" })).toBeDisabled();
  });

  test("with a good token the credentials are checked (a wrong password is the normal error)", async ({
    page,
  }) => {
    await page.goto(`${ADMIN_URL}/login`);
    await signIn(page, `nobody-${Date.now()}@example.com`);
    await expect(page.locator("p[role=alert]")).toContainText("did not match");
  });
});

for (const token of ["wrong-host", "wrong-action"]) {
  test(`ABUSE-01 admin rejects the provider metadata for ${token}`, async ({ page }) => {
    await page.goto(`${ADMIN_URL}/login`);
    await expect(page.locator("input[name='turnstileToken']")).toHaveValue(TURNSTILE_TOKEN);
    await page.getByLabel("Email").fill("synthetic-staff@example.test");
    await page.getByLabel("Password").fill("any-password-1");
    await page.evaluate((value) => {
      const field = document.querySelector<HTMLInputElement>("input[name='turnstileToken']");
      if (!field?.form) throw new Error("Sign-in form is missing");
      field.value = value;
      field.form.requestSubmit();
    }, token);
    await expect(BOT_ALERT(page)).toBeVisible();
  });
}

test("staff login throttles after repeated invalid attempts", async ({ page, context }) => {
  const email = `login-ok-throttle-${crypto.randomUUID()}@example.com`;
  await context.setExtraHTTPHeaders({ "x-real-ip": `test-${crypto.randomUUID()}` });
  await page.goto(`${ADMIN_URL}/login`);
  for (let attempt = 0; attempt < 10; attempt++) {
    const response = page.waitForResponse((r) => r.request().method() === "POST");
    await signIn(page, email);
    await response;
    await expect(page.locator("p[role=alert]")).toContainText("did not match");
  }
  // Even the correct password must be refused, including from a fresh IP (account quota).
  await context.setExtraHTTPHeaders({ "x-real-ip": `test-${crypto.randomUUID()}` });
  await page.getByLabel("Email").fill(email.toUpperCase());
  await page.getByLabel("Password").fill("a-strong-password1");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator("p[role=alert]")).toContainText("Too many attempts");
  await expect(page).toHaveURL(`${ADMIN_URL}/login`);
});

test("staff login throttles password spraying by IP and ignores spoofed forwarding", async ({
  page,
  context,
}) => {
  const ip = `test-${crypto.randomUUID()}`;
  await context.setExtraHTTPHeaders({ "x-real-ip": ip });
  await page.goto(`${ADMIN_URL}/login`);
  for (let attempt = 0; attempt < 10; attempt++) {
    const response = page.waitForResponse((r) => r.request().method() === "POST");
    await signIn(page, `unknown-${crypto.randomUUID()}@example.com`);
    await response;
    await expect(page.locator("p[role=alert]")).toContainText("did not match");
  }
  await context.setExtraHTTPHeaders({
    "x-real-ip": ip,
    "x-forwarded-for": `test-${crypto.randomUUID()}`,
  });
  const email = `login-ok-fresh-${crypto.randomUUID()}@example.com`;
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-strong-password1");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator("p[role=alert]")).toContainText("Too many attempts");
  await context.setExtraHTTPHeaders({ "x-real-ip": `test-${crypto.randomUUID()}` });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-strong-password1");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "You don't have access" })).toBeVisible();
});

test("staff login fails closed when its rate counter is unavailable", async ({ page, context }) => {
  await context.setExtraHTTPHeaders({ "x-real-ip": `test-${crypto.randomUUID()}` });
  await page.goto(`${ADMIN_DB_FAULT_URL}/login`);
  await signIn(page, `login-ok-unavailable-${crypto.randomUUID()}@example.com`);
  await expect(page.locator("p[role=alert]")).toContainText("not answering");
  await expect(page).toHaveURL(`${ADMIN_DB_FAULT_URL}/login`);
});
