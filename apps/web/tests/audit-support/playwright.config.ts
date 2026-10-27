import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import base from "../../playwright.config";
import { LOG_ADMIN, LOG_WEB, OUT, WEB_DIR } from "./paths";

// `npm run test:audit`: the security audit specs (tests/e2e/audit-*.spec.ts) against the same
// throwaway stack as the main suite, but seeded first (global-setup.ts) and with the web and admin
// servers' output copied to .out/log-*.txt, which some specs read to check what the servers log.
// The main config's servers are reused as they are, minus the ones these specs never call.
mkdirSync(OUT, { recursive: true });

const NEEDED_PORTS = new Set([54330, 54329, 3100, 3101, 3200]);
const portOf = (server: { port?: number; url?: string }) =>
  server.port ?? Number(new URL(server.url ?? "http://localhost").port);
const logTo = (port: number) => (port === 3100 ? LOG_WEB : port === 3200 ? LOG_ADMIN : null);

const servers = [base.webServer ?? []].flat().filter((server) => NEEDED_PORTS.has(portOf(server)));

export default defineConfig({
  ...base,
  testDir: "../e2e",
  testMatch: /audit-(int-access-matrix|int-errors|int-lifecycle|pen-render)\.spec\.ts$/,
  fullyParallel: false,
  workers: 1,
  globalSetup: "./global-setup.ts",
  outputDir: `${OUT}/test-results`,
  projects: [
    {
      name: "audit",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: servers.map((server) => {
    const log = logTo(portOf(server));
    // The main config's relative `cwd` is relative to apps/web; this file lives deeper.
    const sameServer = { ...server, cwd: resolve(WEB_DIR, server.cwd ?? ".") };
    // `a && b | tee` pipes only b (the start command), so the build output stays out of the log.
    return log && server.command
      ? { ...sameServer, command: `${server.command} 2>&1 | tee ${log}` }
      : sameServer;
  }),
});
