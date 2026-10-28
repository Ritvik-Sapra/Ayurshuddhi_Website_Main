import { test, expect } from "@playwright/test";

// The limiter's database is made unreachable (port 1), so this runs the real failure path of
// backend/services/rateLimit.ts: a counter that cannot be read must refuse, never allow.
// Set before the module (and the db client it creates) is loaded. This file must be the only one in
// its worker that loads the db client (the unit config runs one worker, and no other unit test does).
process.env.DATABASE_URL = "postgres://postgres:postgres@127.0.0.1:1/postgres";

test("checkRateLimit fails closed when the database cannot be reached", async () => {
  const { checkRateLimit } = await import("@/backend/services/rateLimit");
  const errors: unknown[][] = [];
  const realError = console.error;
  console.error = (...args: unknown[]) => void errors.push(args);
  try {
    expect(await checkRateLimit("signin", ["ip:1.2.3.4", "email:a@b.test"])).toBe("unavailable");
  } finally {
    console.error = realError;
  }
  // The log line carries a code at most: never a key, an IP or an email.
  const logged = JSON.stringify(errors);
  expect(logged).toContain("[rate-limit] failed:");
  expect(logged).not.toMatch(/1\.2\.3\.4|a@b\.test/);
});
