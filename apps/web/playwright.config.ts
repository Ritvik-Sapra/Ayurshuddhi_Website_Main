import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { CLINIC_INBOX, TEST_BLOG_URL, TEST_SITE_URL } from "./tests/e2e/support/site";
import {
  ADMIN_EXTRA_PORTS,
  ADMIN_FAIL_PORT,
  ADMIN_MFA_OFF_PORT,
  ADMIN_MFA_ON_PORT,
  ADMIN_PORT,
  CAPTCHA_SERVER_PORT,
  FAIL_SECRET,
  FAIL_SERVER_PORT,
  PASS_SECRET,
  PASS_SITE_KEY,
} from "./tests/e2e/support/turnstile";

const PORT = 3100;

/** The specs for apps/admin: they run in the "admin" project only. */
const ADMIN_SPECS = /[\\/]admin-[^\\/]+\.spec\.ts$/;

const localProviders = {
  NEXT_FONT_GOOGLE_MOCKED_RESPONSES: resolve(__dirname, "tests/e2e/support/fonts.cjs"),
  NODE_OPTIONS: `--require "${resolve(__dirname, "tests/e2e/support/siteverify.cjs")}"`,
};

/** Environment of the app server (and of the second, bot-check-always-fails one). */
const appEnv = {
  ...localProviders,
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
  NEXT_PUBLIC_BLOG_URL: TEST_BLOG_URL,
  // As on Vercel's production deployment, so the *.vercel.app redirect is live (seo.spec.ts).
  VERCEL_ENV: "production",
  // Cloudflare's test keys: the widget always passes, and the secret accepts any token.
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: PASS_SITE_KEY,
  TURNSTILE_SECRET_KEY: PASS_SECRET,
};

/** Environment of the admin app (apps/admin): the same throwaway database and Supabase mock. */
const adminEnv = {
  ...localProviders,
  DATABASE_URL: appEnv.DATABASE_URL,
  NEXT_PUBLIC_SUPABASE_URL: appEnv.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: appEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: PASS_SITE_KEY,
  TURNSTILE_SECRET_KEY: PASS_SECRET,
  ADMIN_URL: `http://localhost:${ADMIN_PORT}`,
  // The Vercel Analytics API, answered by the mock (it stands in for api.vercel.com): numbers by
  // default, and a different project id makes it hang or answer 429 (see mock-supabase.mjs).
  VERCEL_API_TOKEN: "tok_test",
  VERCEL_PROJECT_ID: "prj_ok",
  VERCEL_TEAM_ID: "team_test",
  VERCEL_API_BASE_URL: "http://localhost:54329",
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
      testIgnore: ADMIN_SPECS,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "mobile",
      testIgnore: ADMIN_SPECS,
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } },
    },
    {
      // The admin app (apps/admin, served on :3200 by the webServers below): its access rules,
      // the second sign-in step and the staff actions. Desktop only: it is a staff panel.
      name: "admin",
      testMatch: ADMIN_SPECS,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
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
      // The admin app: its own build, in its own directory, on the same mock and test database.
      env: adminEnv,
      cwd: "../admin",
      command: `npx next build && npx next start --port ${ADMIN_PORT}`,
      url: `http://localhost:${ADMIN_PORT}/login`,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
    },
    {
      // The same admin build with Cloudflare's always-fail secret: every bot check fails there.
      env: { ...adminEnv, TURNSTILE_SECRET_KEY: FAIL_SECRET },
      cwd: "../admin",
      command: `npx next start --port ${ADMIN_FAIL_PORT}`,
      url: `http://localhost:${ADMIN_FAIL_PORT}/login`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      // The same admin build with two-factor switched off (ADMIN_MFA_REQUIRED=0), kept on its own
      // port so the flag-off cases never touch the default run.
      env: { ...adminEnv, ADMIN_MFA_REQUIRED: "0" },
      cwd: "../admin",
      command: `npx next start --port ${ADMIN_MFA_OFF_PORT}`,
      url: `http://localhost:${ADMIN_MFA_OFF_PORT}/login`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      // ...and with the flag set to "1": required, exactly like unset.
      env: { ...adminEnv, ADMIN_MFA_REQUIRED: "1" },
      cwd: "../admin",
      command: `npx next start --port ${ADMIN_MFA_ON_PORT}`,
      url: `http://localhost:${ADMIN_MFA_ON_PORT}/login`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    // The same admin build with one dependency stalled or broken each (see admin-resilience.spec.ts).
    ...(
      [
        [ADMIN_EXTRA_PORTS.vercelHang, { VERCEL_PROJECT_ID: "prj_hang" }],
        [ADMIN_EXTRA_PORTS.vercel429, { VERCEL_PROJECT_ID: "prj_429" }],
        [
          ADMIN_EXTRA_PORTS.dbStalled,
          { DATABASE_URL: "postgres://postgres:postgres@127.0.0.1:54331/postgres" },
        ],
        [
          ADMIN_EXTRA_PORTS.dbFault,
          { DATABASE_URL: `${appEnv.DATABASE_URL}?search_path=faultschema` },
        ],
      ] as const
    ).map(([port, env]) => ({
      env: { ...adminEnv, ...env },
      cwd: "../admin",
      command: `npx next start --port ${port}`,
      url: `http://localhost:${port}/login`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    })),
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
