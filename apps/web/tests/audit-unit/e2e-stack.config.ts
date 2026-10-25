import { defineConfig, devices } from "@playwright/test";

// Security audit only: runs tests/e2e/audit-*.spec.ts against the already-running shared audit
// stack (web :3100/:3101/:3102, admin :3200, mock Supabase :54329, test Postgres :54330). No
// webServer: the stack is started and stopped by the audit lead, never by these tests.
// Run from apps/web: npx playwright test -c tests/audit-unit/e2e-stack.config.ts
export default defineConfig({
  testDir: "../e2e",
  testMatch: /audit-.*\.spec\.ts$/,
  fullyParallel: true,
  workers: 4,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3100" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] } }],
});
