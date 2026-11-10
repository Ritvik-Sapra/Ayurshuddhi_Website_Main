import { expect, test } from "./support/browser";
import { chunkSession, newTestUser, signIn, startPendingGoogleSignIn } from "./support/session";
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

test("a pending Google sign-in cannot restore the session after fallback staff sign-out", async ({
  page,
  context,
}) => {
  const user = newTestUser({ aal: "aal2" });
  user.email = `logout-server-fail-${user.email}`;
  await seedMember(user);
  await setRole(user.id, "admin");
  const oauthTab = await context.newPage();
  await startPendingGoogleSignIn(oauthTab, ADMIN_URL);
  await signIn(context, ADMIN_URL, user);
  await page.goto(`${ADMIN_URL}/bookings`);

  await page.getByRole("button", { name: /^Account menu:/ }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(`${ADMIN_URL}/login?signout=local`);
  const afterLogout = (await context.cookies(ADMIN_URL)).map(({ name }) => name);
  expect(afterLogout).not.toContain("sb-localhost-auth-token");

  const code = encodeURIComponent(`google:${user.id}:${user.email}:returning`);
  await oauthTab.goto(`${ADMIN_URL}/auth/callback?code=${code}`);
  const afterCallback = (await context.cookies(ADMIN_URL)).map(({ name }) => name);
  expect.soft(afterLogout.filter((name) => name.startsWith("sb-localhost-auth-token"))).toEqual([]);
  expect.soft(afterCallback).not.toContain("sb-localhost-auth-token");
  await expect(oauthTab).toHaveURL(`${ADMIN_URL}/login?error=auth`);
});

for (const scope of ["global", "local"] as const) {
  test(`a stalled ${scope} staff sign-out still deletes the session cookie within the deadline`, async ({
    page, context, request,
  }) => {
    const user = newTestUser({ aal: "aal2" });
    user.email = `logout-stall-${scope}-${user.email}`;
    await seedMember(user);
    await setRole(user.id, "admin");
    await signIn(context, ADMIN_URL, user);
    if (scope === "local") await chunkSession(context, ADMIN_URL);
    await page.goto(`${ADMIN_URL}/bookings`);
    const saved = (await context.cookies()).map((cookie) => `${cookie.name}=${cookie.value}`).join("; ");
    await context.addCookies([{ name: "sb-other-auth-token", value: "unrelated", url: ADMIN_URL }]);
    await page.getByRole("button", { name: /^Account menu:/ }).click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL(`${ADMIN_URL}/login?signout=local`, { timeout: 8_000 });
    await expect(page.getByRole("status")).toContainText("Your other sessions may still be active");
    expect((await context.cookies()).some((cookie) => cookie.name.startsWith("sb-localhost-auth-token"))).toBe(false);
    expect((await context.cookies()).some((cookie) => cookie.name === "sb-other-auth-token")).toBe(true);
    if (scope === "global") {
      expect((await request.get(`${ADMIN_URL}/bookings`, { headers: { cookie: saved }, maxRedirects: 0 })).status()).toBe(200);
      await expect.poll(async () => (await request.get(`${ADMIN_URL}/bookings`, { headers: { cookie: saved }, maxRedirects: 0 })).status(), { timeout: 12_000 }).toBe(307);
      expect((await context.cookies()).some((cookie) => cookie.name.startsWith("sb-localhost-auth-token"))).toBe(false);
    }
  });
}

for (const failure of ["server", "network"] as const) {
  test(`failed ${failure} staff logout clears this device and warns about other sessions`, async ({
    page, context, browser, baseURL,
  }) => {
    const user = newTestUser({ aal: "aal2" });
    user.email = `logout-${failure}-fail-${user.email}`;
    await seedMember(user);
    await setRole(user.id, "admin");
    const other = await browser.newContext();
    await signIn(other, baseURL!, user);
    expect((await (await other.request.get(`${baseURL}/api/me`)).json()).email).toBe(user.email);
    await signIn(context, ADMIN_URL, user);
    await page.goto(`${ADMIN_URL}/bookings`);
    await page.getByRole("button", { name: /^Account menu:/ }).click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL(`${ADMIN_URL}/login?signout=local`);
    await expect(page.getByRole("status")).toContainText("Your other sessions may still be active");
    expect((await context.cookies()).some((cookie) => cookie.name.includes("-auth-token"))).toBe(false);
    expect((await (await other.request.get(`${baseURL}/api/me`)).json()).email).toBe(user.email);
    await other.close();
  });
}
