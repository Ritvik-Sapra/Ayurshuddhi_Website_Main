// Cloudflare's published Turnstile test keys (https://developers.cloudflare.com/turnstile/troubleshooting/testing/).
// They never contact a real widget: the site key always shows a passing check and hands out the
// dummy token, the first secret accepts any token, the second rejects every token.

export const PASS_SITE_KEY = "1x00000000000000000000AA";
export const PASS_SECRET = "1x0000000000000000000000000000000AA";
export const FAIL_SECRET = "2x0000000000000000000000000000000AA";

/** What the test site key's widget puts in the form (any non-empty string passes PASS_SECRET). */
export const TURNSTILE_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";

/** The same build, started a second time with FAIL_SECRET: every bot check fails there. */
export const FAIL_SERVER_PORT = 3101;
export const FAIL_SERVER_URL = `http://localhost:${FAIL_SERVER_PORT}`;

/**
 * A third start of the same build for Supabase's own CAPTCHA protection: SUPABASE_CAPTCHA=1 (so
 * this server leaves the token for Supabase to check) with the always-fail secret (so any check
 * made here would fail). A request that gets through proves the server did not spend the token.
 */
export const CAPTCHA_SERVER_PORT = 3102;
export const CAPTCHA_SERVER_URL = `http://localhost:${CAPTCHA_SERVER_PORT}`;

/** The admin app (apps/admin), built once and started twice: Cloudflare's test keys, then the always-fail secret. */
export const ADMIN_URL = "http://localhost:3200";
export const ADMIN_PORT = 3200;
export const ADMIN_FAIL_PORT = 3201;
export const ADMIN_FAIL_URL = `http://localhost:${ADMIN_FAIL_PORT}`;

/** The same admin build started with ADMIN_MFA_REQUIRED=0 (two-factor off) and with it set to 1 (on). */
export const ADMIN_MFA_OFF_URL = "http://localhost:3202";
export const ADMIN_MFA_OFF_PORT = 3202;
export const ADMIN_MFA_ON_URL = "http://localhost:3203";
export const ADMIN_MFA_ON_PORT = 3203;

/** Admin servers for the "what if a dependency stalls or fails" tests (same build, different environment). */
export const ADMIN_VERCEL_HANG_URL = "http://localhost:3204"; // Vercel never answers
export const ADMIN_VERCEL_429_URL = "http://localhost:3205"; // Vercel answers 429
export const ADMIN_DB_STALLED_URL = "http://localhost:3206"; // the database accepts and never answers
export const ADMIN_DB_FAULT_URL = "http://localhost:3207"; // the database has no bookings or messages tables
export const ADMIN_EXTRA_PORTS = {
  vercelHang: 3204,
  vercel429: 3205,
  dbStalled: 3206,
  dbFault: 3207,
};
