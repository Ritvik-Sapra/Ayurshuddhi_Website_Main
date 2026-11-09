import { expect, test } from "./support/browser";
import { newTestUser, signIn } from "./support/session";
import { seedMember, setRole } from "./support/db";
import { ADMIN_URL } from "./support/turnstile";

test("a logged-out staff session cannot authenticate further requests", async ({
  page,
  context,
  request,
  browser,
  baseURL,
}) => {
  const user = newTestUser({ aal: "aal2" });
  await seedMember(user);
  await setRole(user.id, "admin");
  await signIn(context, ADMIN_URL, user);
  const saved = (await context.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
  expect(
    (
      await request.get(`${ADMIN_URL}/bookings`, { headers: { cookie: saved }, maxRedirects: 0 })
    ).status(),
  ).toBe(200);
  const other = await browser.newContext();
  await signIn(other, baseURL!, user);
  expect((await (await other.request.get(`${baseURL}/api/me`)).json()).email).toBe(user.email);
  await page.goto(`${ADMIN_URL}/bookings`);
  await page.getByRole("button", { name: /^Account menu:/ }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(`${ADMIN_URL}/login`);
  const replay = await request.get(`${ADMIN_URL}/bookings`, {
    headers: { cookie: saved },
    maxRedirects: 0,
  });
  expect(replay.status()).toBe(307);
  expect(replay.headers().location).toBe("/login");
  // Global logout also revokes a different session of the same account in the web app.
  expect(await (await other.request.get(`${baseURL}/api/me`)).json()).toEqual({ user: null });
  await other.close();
  await signIn(context, ADMIN_URL, user);
  expect((await context.request.get(`${ADMIN_URL}/bookings`, { maxRedirects: 0 })).status()).toBe(
    200,
  );
});
