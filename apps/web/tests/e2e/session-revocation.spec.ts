import { expect, test } from "./support/browser";
import {
  chunkSession,
  MOCK_SUPABASE_URL,
  newTestUser,
  signIn,
  startPendingGoogleSignIn,
} from "./support/session";
import { seedMember } from "./support/db";

test("a logged-out session cannot authenticate further requests", async ({
  page,
  context,
  request,
  baseURL,
}) => {
  const user = newTestUser();
  await seedMember(user);
  await signIn(context, baseURL!, user);
  const authCookie = (await context.cookies()).find((c) => c.name === "sb-localhost-auth-token")!;
  const token = JSON.parse(
    Buffer.from(authCookie.value.slice(7), "base64url").toString(),
  ).access_token;
  const saved = (await context.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
  expect((await (await request.get("/api/me", { headers: { cookie: saved } })).json()).email).toBe(
    user.email,
  );
  await page.goto("/profile");
  await page.getByRole("button", { name: "Log out", exact: true }).first().click();
  await expect(page).toHaveURL(/\/login/);
  // The provider still accepts the unexpired JWT: the app must check its session row.
  expect(
    (
      await request.get(`${MOCK_SUPABASE_URL}/auth/v1/user`, {
        headers: { authorization: `Bearer ${token}` },
      })
    ).status(),
  ).toBe(200);
  expect(await (await request.get("/api/me", { headers: { cookie: saved } })).json()).toEqual({
    user: null,
  });
  await signIn(context, baseURL!, user);
  expect((await (await context.request.get("/api/me")).json()).email).toBe(user.email);
});

test("the sign-out confirmation is not shown while still authenticated", async ({
  page, context, baseURL,
}) => {
  const user = newTestUser();
  await seedMember(user);
  await signIn(context, baseURL!, user);
  await page.goto("/login?signout=local");
  await expect(page.getByText("You have signed out on this device.")).toHaveCount(0);
  expect((await (await context.request.get(`${baseURL}/api/me`)).json()).email).toBe(user.email);
});

test("the sign-out confirmation is not shown with an authenticated chunked session", async ({
  page, context, baseURL,
}) => {
  const user = newTestUser();
  await seedMember(user);
  await signIn(context, baseURL!, user);
  await chunkSession(context, baseURL!);
  await page.goto("/login?signout=local");
  await expect(page.getByText("You have signed out on this device.")).toHaveCount(0);
  expect((await (await context.request.get(`${baseURL}/api/me`)).json()).email).toBe(user.email);
});

test("sign-out from /profile clears the session cookie even when /auth/v1/user stalls", async ({
  page,
  context,
  baseURL,
  request,
}) => {
  const user = newTestUser();
  user.email = `logout-server-fail-${user.email}`;
  await seedMember(user);
  await signIn(context, baseURL!, user);
  await chunkSession(context, baseURL!);
  await page.goto("/profile");
  const logout = page.getByRole("button", { name: "Log out", exact: true });
  await expect(logout).toBeVisible();
  const stall = await request.post(`${MOCK_SUPABASE_URL}/__stall-user`, {
    data: { email: user.email },
  });
  expect(stall.ok()).toBe(true);

  await logout.click({ noWaitAfter: true });
  await expect
    .poll(
      async () =>
        (await context.cookies(baseURL!))
          .map(({ name }) => name)
          .filter((name) => name.startsWith("sb-localhost-auth-token")),
      { timeout: 8_000 },
    )
    .toEqual([]);
  await expect(page).toHaveURL(/\/login\?signout=local$/);
});

test("the profile sign-out route requires a same-origin POST", async ({ context, baseURL }) => {
  const user = newTestUser();
  await seedMember(user);
  await signIn(context, baseURL!, user);
  const endpoint = "/api/auth/sign-out";

  expect((await context.request.get(endpoint)).status()).toBe(405);
  expect((await context.request.post(endpoint)).status()).toBe(403);
  expect(
    (await context.request.post(endpoint, { headers: { origin: "https://other.test" } })).status(),
  ).toBe(403);
  expect((await (await context.request.get("/api/me")).json()).email).toBe(user.email);
});

test("a pending Google sign-in cannot restore the session after fallback sign-out", async ({
  page,
  context,
  baseURL,
}) => {
  const user = newTestUser();
  user.email = `logout-server-fail-${user.email}`;
  await seedMember(user);
  const oauthTab = await context.newPage();
  await startPendingGoogleSignIn(oauthTab, baseURL!);
  await signIn(context, baseURL!, user);
  await page.goto("/profile");

  await page.getByRole("button", { name: "Log out", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?signout=local$/);
  const afterLogout = (await context.cookies(baseURL!)).map(({ name }) => name);
  expect(afterLogout).not.toContain("sb-localhost-auth-token");

  const code = encodeURIComponent(`google:${user.id}:${user.email}:returning`);
  await oauthTab.goto(`/auth/callback?code=${code}`);
  const afterCallback = (await context.cookies(baseURL!)).map(({ name }) => name);
  expect.soft(afterLogout.filter((name) => name.startsWith("sb-localhost-auth-token"))).toEqual([]);
  expect.soft(afterCallback).not.toContain("sb-localhost-auth-token");
  await expect(oauthTab).toHaveURL(/\/login\?error=auth$/);
});

for (const scope of ["global", "local"] as const) {
  test(`a stalled ${scope} sign-out still deletes the session cookie within the deadline`, async ({
    page, context, baseURL, request,
  }) => {
    const user = newTestUser();
    user.email = `logout-stall-${scope}-${user.email}`;
    await seedMember(user);
    await signIn(context, baseURL!, user);
    if (scope === "local") await chunkSession(context, baseURL!);
    await page.goto("/profile");
    const saved = (await context.cookies()).map((cookie) => `${cookie.name}=${cookie.value}`).join("; ");
    await context.addCookies([{ name: "sb-other-auth-token", value: "unrelated", url: baseURL! }]);
    await page.getByRole("button", { name: "Log out", exact: true }).first().click();
    await expect(page).toHaveURL(/\/login\?signout=local$/, { timeout: 8_000 });
    await expect(page.getByRole("status")).toContainText("Your other sessions may still be active");
    expect((await context.cookies()).some((cookie) => cookie.name.startsWith("sb-localhost-auth-token"))).toBe(false);
    expect((await context.cookies()).some((cookie) => cookie.name === "sb-other-auth-token")).toBe(true);
    if (scope === "global") {
      expect((await (await request.get("/api/me", { headers: { cookie: saved } })).json()).email).toBe(user.email);
      await expect.poll(async () => (await (await request.get("/api/me", { headers: { cookie: saved } })).json()).user, { timeout: 12_000 }).toBeNull();
      expect((await context.cookies()).some((cookie) => cookie.name.startsWith("sb-localhost-auth-token"))).toBe(false);
    }
  });
}

for (const failure of ["server", "network"] as const) {
  test(`failed ${failure} logout clears this device and warns about other sessions`, async ({
    page, context, browser, baseURL,
  }) => {
    const user = newTestUser();
    user.email = `logout-${failure}-fail-${user.email}`;
    await seedMember(user);
    const other = await browser.newContext();
    await signIn(other, baseURL!, user);
    expect((await (await other.request.get(`${baseURL}/api/me`)).json()).email).toBe(user.email);
    await signIn(context, baseURL!, user);
    await page.goto("/profile");
    await page.getByRole("button", { name: "Log out", exact: true }).first().click();
    await expect(page).toHaveURL(/\/login\?signout=local$/);
    await expect(page.getByRole("status")).toContainText("Your other sessions may still be active");
    expect((await context.cookies()).some((cookie) => cookie.name.includes("-auth-token"))).toBe(false);
    expect((await (await other.request.get(`${baseURL}/api/me`)).json()).email).toBe(user.email);
    await other.close();
  });
}
