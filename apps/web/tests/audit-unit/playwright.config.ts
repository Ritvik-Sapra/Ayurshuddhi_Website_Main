import { defineConfig } from "@playwright/test";

// Security audit only: plain function tests (no browser, no web server) run with Playwright's
// test runner. Run from apps/web:  npx playwright test -c tests/audit-unit/playwright.config.ts
//
// "server-only" throws unless Node resolves the "react-server" export condition, so workers get
// that condition. The env below is the same fake set the e2e stack uses; nothing connects anywhere.
process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS ?? ""} --conditions=react-server`.trim();
Object.assign(process.env, {
  DATABASE_URL: "postgres://postgres:postgres@127.0.0.1:54330/postgres",
  RESEND_API_KEY: "re_test_key",
  TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
  NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54329",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_test",
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
  NEXT_PUBLIC_SITE_URL: "https://ayurshuddhi.test",
});

export default defineConfig({
  testDir: ".",
  outputDir: "/private/tmp/claude-502/-Users-Naman-Desktop-Ayurshuddhi-Website-Main/6c48b52b-f816-43c0-b4bf-e82c816741d3/scratchpad/unit/test-results",
  testMatch: /.*\.unit\.ts$/,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  projects: [{ name: "unit" }],
});
