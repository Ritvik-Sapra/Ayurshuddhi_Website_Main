import { defineConfig, devices } from "@playwright/test";
import { CLINIC_INBOX, TEST_SITE_URL } from "./tests/e2e/support/site";
import {
  CAPTCHA_SERVER_PORT,
  FAIL_SECRET,
  FAIL_SERVER_PORT,
  PASS_SECRET,
  PASS_SITE_KEY,
} from "./tests/e2e/support/turnstile";

const PORT = 3100;

/** Environment of the app server (and of the second, bot-check-always-fails one). */
const appEnv = {
  NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54329",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_test",
  DATABASE_URL: "postgres://postgres:postgres@127.0.0.1:54330/postgres",
  // The welcome email goes to the mock (it stands in for Resend), never to the real API.
  RESEND_API_KEY: "re_test_key",
  RESEND_BASE_URL: "http://localhost:54329",
  // Booking and contact alerts go here (read back through the Resend mock).
  CONTACT_TO_EMAIL: CLINIC_INBOX,
  // Production builds require a public origin; the pages are still served from localhost.
  NEXT_PUBLIC_SITE_URL: TEST_SITE_URL,
  // As on Vercel's production deployment, so the *.vercel.app redirect is live (seo.spec.ts).
  VERCEL_ENV: "production",
  // Cloudflare's test keys: the widget always passes, and the secret accepts any token.
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: PASS_SITE_KEY,
  TURNSTILE_SECRET_KEY: PASS_SECRET,
};

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
  ],
  // Tests run against the production build.
  // Nothing reaches the real project: Supabase Auth is a local mock and the database is a
  // throwaway local Postgres (both in tests/e2e/support). These env values override .env.local
  // for the build and the server.
  webServer: [
    {
      command: "node tests/e2e/support/test-db.mjs",
      port: 54330,
      reuseExistingServer: false,
      timeout: 60_000,
      // Lets the script stop Postgres and delete its temp data directory.
      gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
    },
    {
      command: "node tests/e2e/support/mock-supabase.mjs",
      url: "http://localhost:54329/health",
      reuseExistingServer: !process.env.CI,
    },
    {
      env: appEnv,
      command: `npm run build && npm run start -- -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
    },
    {
      // Needs the build above (a webServer starts only after the previous one is up). Same app,
      // but Cloudflare's always-fail secret, to prove the server really rejects a failed check.
      env: { ...appEnv, TURNSTILE_SECRET_KEY: FAIL_SECRET },
      command: `npm run start -- -p ${FAIL_SERVER_PORT}`,
      url: `http://localhost:${FAIL_SERVER_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      // Supabase's CAPTCHA protection on (SUPABASE_CAPTCHA=1): this server must leave the token
      // for Supabase. Always-fail secret, so a check made here would refuse every request.
      env: { ...appEnv, TURNSTILE_SECRET_KEY: FAIL_SECRET, SUPABASE_CAPTCHA: "1" },
      command: `npm run start -- -p ${CAPTCHA_SERVER_PORT}`,
      url: `http://localhost:${CAPTCHA_SERVER_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
