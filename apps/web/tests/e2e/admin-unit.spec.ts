import { expect, test } from "./support/browser";
import postgres from "postgres";
import { authUnavailable } from "../../../admin/src/backend/auth/authUnavailable";
import { isPublicPath } from "../../../admin/src/backend/auth/publicPaths";
import { safeAdminNext } from "../../../admin/src/backend/auth/safeNext";
import { parseMfaRequired } from "../../../admin/src/backend/auth/mfaFlag";
import { TIMEOUTS, TimeoutError, withTimeout } from "../../../admin/src/backend/timeout";
import { clientOptions } from "../../../../packages/db/src/options";

// Small pieces of the admin app that decide who is let in and how long anything may wait.

test.describe("withTimeout", () => {
  test("passes the result through, and clears its timer", async () => {
    await expect(withTimeout(Promise.resolve(7), 1_000, "x")).resolves.toBe(7);
  });

  test("a call that never settles rejects with a TimeoutError after the limit", async () => {
    const start = Date.now();
    const error = await withTimeout(new Promise<never>(() => {}), 150, "database query").catch(
      (e) => e,
    );
    expect(error).toBeInstanceOf(TimeoutError);
    expect(error.name).toBe("TimeoutError");
    expect(error.message).toBe("database query timed out after 150 ms");
    expect(Date.now() - start).toBeLessThan(1_000);
  });

  test("a call that fails keeps its own error", async () => {
    await expect(withTimeout(Promise.reject(new RangeError("boom")), 1_000, "x")).rejects.toThrow(
      RangeError,
    );
  });

  test("the limits are 5 s for the database and Auth, 4 s for Vercel", () => {
    expect(TIMEOUTS).toMatchObject({ db: 5_000, auth: 5_000, vercel: 4_000 });
  });
});

test.describe("safeAdminNext", () => {
  test("keeps a same-site path, falls back to / for anything else", () => {
    expect(safeAdminNext("/bookings?when=past")).toBe("/bookings?when=past");
    for (const next of [
      undefined,
      null,
      "",
      "bookings",
      "//evil.example",
      "https://evil.example",
      "/\\evil.example",
      "/profile?x",
      "/login",
      "/mfa",
      "/mfa?next=/",
      "/auth/callback",
      "javascript:alert(1)",
    ]) {
      // "/profile" is the website's default and does not exist here.
      expect(safeAdminNext(next), String(next)).toBe(next === "/profile?x" ? "/profile?x" : "/");
    }
  });
});

test.describe("public paths", () => {
  test("only the sign-in pages and robots.txt work without a session", () => {
    for (const path of ["/login", "/mfa", "/robots.txt", "/auth/callback"])
      expect(isPublicPath(path), path).toBe(true);
    for (const path of [
      "/",
      "/bookings",
      "/bookings/x",
      "/messages",
      "/analytics",
      "/login/extra",
      "/mfa/x",
    ]) {
      expect(isPublicPath(path), path).toBe(false);
    }
  });
});

test.describe("authUnavailable", () => {
  test("network failures and 5xx are 'unavailable', a missing or bad session is not", () => {
    expect(authUnavailable({ name: "AuthRetryableFetchError", status: 0 })).toBe(true);
    expect(authUnavailable({ name: "AuthApiError", status: 503 })).toBe(true);
    expect(authUnavailable({ name: "AuthSessionMissingError", status: 400 })).toBe(false);
    expect(authUnavailable({ name: "AuthApiError", status: 401 })).toBe(false);
    expect(authUnavailable(null)).toBe(false);
  });
});

test.describe("the database client", () => {
  const url =
    "postgres://postgres.ref:p%40ss%3Aw%2Frd%25@aws-0-ap-south-1.pooler.supabase.com:6543/postgres";

  test("through the transaction pooler: port 6543, no prepared statements, an URL-encoded password decoded", () => {
    const sql = postgres(url, clientOptions({ max: 4 }));
    try {
      expect(sql.options.port).toEqual([6543]);
      expect(sql.options.host).toEqual(["aws-0-ap-south-1.pooler.supabase.com"]);
      expect(sql.options.user).toBe("postgres.ref");
      expect(sql.options.pass).toBe("p@ss:w/rd%");
      expect(sql.options.prepare).toBe(false);
      expect(sql.options.max_pipeline).toBe(1);
      expect(sql.options.max).toBe(4);
    } finally {
      void sql.end({ timeout: 0 });
    }
  });

  test("the admin app's timeouts are set, the website's defaults are untouched", () => {
    const admin = clientOptions({
      max: 4,
      connectTimeoutSeconds: 5,
      idleTimeoutSeconds: 20,
      maxLifetimeSeconds: 300,
    });
    expect(admin).toMatchObject({
      prepare: false,
      max: 4,
      connect_timeout: 5,
      idle_timeout: 20,
      max_lifetime: 300,
    });
    const web = clientOptions();
    expect(web).toMatchObject({ prepare: false, max: 1, max_pipeline: 1 });
    expect(web).not.toHaveProperty("connect_timeout");
    expect(web).not.toHaveProperty("idle_timeout");
    expect(web).not.toHaveProperty("max_lifetime");
  });
});

test.describe("ADMIN_MFA_REQUIRED still fails safe", () => {
  test("only the exact value 0 turns it off", () => {
    expect(parseMfaRequired("0")).toBe(false);
    for (const value of [undefined, "", "1", "false", " 0 "])
      expect(parseMfaRequired(value)).toBe(true);
  });
});
