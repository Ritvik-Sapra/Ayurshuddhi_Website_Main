import { expect, type BrowserContext, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fakeAccessToken } from "./ids.mjs";

/** Must match the URL the web server is given in playwright.config.ts. */
export const MOCK_SUPABASE_URL = "http://localhost:54329";

export type TestUser = {
  id: string;
  email: string;
  fullName?: string;
  provider?: "email" | "google";
  /** Authenticator assurance level the session token carries (admin app: aal2 passes the MFA gate). */
  aal?: "aal1" | "aal2";
  /** True for a session whose access token ran out an hour ago (its refresh token is no good either). */
  expired?: boolean;
  /** False for an account whose email address is not confirmed yet. */
  emailConfirmed?: boolean;
};

const base64url = (value: string) => Buffer.from(value).toString("base64url");

/** A new user for one test, so tests never share rows in the test database. */
export function newTestUser(overrides: Partial<TestUser> = {}): TestUser {
  const id = randomUUID();
  return {
    id,
    email: `member-${id.slice(0, 8)}@example.com`,
    fullName: "Test Member",
    ...overrides,
  };
}

/**
 * Signs the browser in as `user`: writes the @supabase/ssr session cookie the server reads. The
 * token is a fake JWT that only tests/e2e/support/mock-supabase.mjs accepts.
 */
export async function signIn(context: BrowserContext, baseURL: string, user: TestUser) {
  const expiresAt = Math.floor(Date.now() / 1000) + (user.expired ? -3600 : 3600);
  const userMetadata = user.fullName ? { full_name: user.fullName } : {};
  const accessToken = fakeAccessToken(user);
  const session = {
    access_token: accessToken,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: expiresAt,
    refresh_token: "e2e-refresh-token",
    user: {
      id: user.id,
      aud: "authenticated",
      email: user.email,
      user_metadata: userMetadata,
      app_metadata: { provider: user.provider ?? "email" },
      created_at: "2026-01-01T00:00:00Z",
    },
  };
  const storageKey = `sb-${new URL(MOCK_SUPABASE_URL).hostname.split(".")[0]}-auth-token`;
  await context.addCookies([
    {
      name: storageKey,
      value: `base64-${base64url(JSON.stringify(session))}`,
      url: baseURL,
      sameSite: "Lax",
    },
  ]);
}

/** Model the chunked cookies produced for larger Supabase sessions. */
export async function chunkSession(context: BrowserContext, baseURL: string) {
  const cookie = (await context.cookies(baseURL)).find(({ name }) => name === "sb-localhost-auth-token");
  if (!cookie) throw new Error("Missing test session cookie");
  const split = Math.floor(cookie.value.length / 2);
  await context.clearCookies({ name: cookie.name });
  await context.addCookies([
    { name: `${cookie.name}.0`, value: cookie.value.slice(0, split), url: baseURL },
    { name: `${cookie.name}.1`, value: cookie.value.slice(split), url: baseURL },
  ]);
}

/** Pause the provider redirect while the real app and SDK store the pending PKCE cookies. */
export async function startPendingGoogleSignIn(page: Page, origin: string) {
  await page.route(`${MOCK_SUPABASE_URL}/auth/v1/authorize?**`, (route) =>
    route.fulfill({ contentType: "text/html", body: "Google sign-in paused for this test" }),
  );
  await page.goto(`${origin}/login`);
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(/localhost:54329\/auth\/v1\/authorize\?/);
  const cookies = await page.context().cookies(origin);
  expect(cookies.map(({ name }) => name)).toContain("sb-localhost-auth-token-code-verifier");
}
