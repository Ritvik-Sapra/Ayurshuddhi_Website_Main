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
