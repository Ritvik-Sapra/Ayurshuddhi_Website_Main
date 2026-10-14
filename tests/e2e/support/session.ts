import type { BrowserContext } from "@playwright/test";

/** Must match the user in mock-supabase.mjs and the URL the web server is given in playwright.config.ts. */
export const MOCK_SUPABASE_URL = "http://localhost:54329";
const TEST_USER_ID = "00000000-0000-4000-8000-000000000001";

const base64url = (value: string) => Buffer.from(value).toString("base64url");

/**
 * Signs the browser in as the mock member: writes the @supabase/ssr session cookie the server
 * reads. The token is a fake JWT that only tests/e2e/support/mock-supabase.mjs accepts.
 */
export async function signInAsMember(context: BrowserContext, baseURL: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  const accessToken = [
    base64url(JSON.stringify({ alg: "HS256", typ: "JWT" })),
    base64url(
      JSON.stringify({ sub: TEST_USER_ID, exp: expiresAt, aud: "authenticated", e2e: true }),
    ),
    "e2e-signature",
  ].join(".");
  const session = {
    access_token: accessToken,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: expiresAt,
    refresh_token: "e2e-refresh-token",
    user: {
      id: TEST_USER_ID,
      aud: "authenticated",
      email: "member@example.com",
      user_metadata: { full_name: "Test Member" },
      app_metadata: { provider: "email" },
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
