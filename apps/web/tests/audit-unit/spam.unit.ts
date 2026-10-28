import { test, expect } from "@playwright/test";

// Dynamic import: the file list is built in the main process, which lacks the react-server
// condition that "server-only" needs; the workers have it (see playwright.config.ts).
type Spam = typeof import("@/backend/services/spam");
let isCaptchaError: Spam["isCaptchaError"], verifyTurnstile: Spam["verifyTurnstile"];
test.beforeAll(async () => {
  ({ isCaptchaError, verifyTurnstile } = await import("@/backend/services/spam"));
});

// spam.ts imports "server-only" + backend/env.ts; both load fine here (see playwright.config.ts),
// so the REAL module is exercised. (The rate limiter moved to the database: rateLimit.unit.ts.)
const realNow = Date.now;

test.describe("clientIpFrom (backend/requestContext.ts)", () => {
  let clientIpFrom: typeof import("@/backend/requestContext")["clientIpFrom"];
  test.beforeAll(async () => {
    ({ clientIpFrom } = await import("@/backend/requestContext"));
  });
  const from = (headers: Record<string, string>) => clientIpFrom(new Headers(headers));

  test("x-real-ip wins, then x-vercel-forwarded-for, both trimmed", () => {
    expect(from({ "x-real-ip": " 1.2.3.4 ", "x-vercel-forwarded-for": "9.9.9.9" })).toBe("1.2.3.4");
    expect(from({ "x-vercel-forwarded-for": " 9.9.9.9 " })).toBe("9.9.9.9");
  });
  test("x-forwarded-for is never read, whatever it holds (its leftmost value is the client's)", () => {
    expect(from({ "x-forwarded-for": "6.6.6.6, 7.7.7.7", "x-real-ip": "1.2.3.4" })).toBe("1.2.3.4");
    expect(from({ "x-forwarded-for": "6.6.6.6" })).toBe("127.0.0.1"); // not on Vercel: the local-development constant
    expect(from({ "x-forwarded-for": "evil-key" })).not.toBe("evil-key");
  });
  test("no usable header falls back to one constant", () => {
    expect(from({})).toBe("127.0.0.1");
    expect(from({ "x-real-ip": "   " })).toBe("127.0.0.1");
  });
});

test("isCaptchaError", () => {
  expect(isCaptchaError({ code: "captcha_failed" })).toBe(true);
  expect(isCaptchaError({ code: "other" })).toBe(false);
  expect(isCaptchaError({})).toBe(false);
});

test.describe("verifyTurnstile (fetch mocked; nothing leaves the machine)", () => {
  const realFetch = globalThis.fetch;
  let calls: { url: string; init: RequestInit }[] = [];
  test.beforeEach(() => {
    calls = [];
    // restore a real clock for the AbortSignal.timeout case
    Date.now = realNow;
  });
  test.afterEach(() => {
    globalThis.fetch = realFetch;
  });
  const mock = (impl: (url: string, init: RequestInit) => Promise<Response> | Response) => {
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init: init ?? {} });
      return impl(String(url), init ?? {});
    }) as typeof fetch;
  };
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  test("success:true -> true; request shape", async () => {
    mock(() => json({ success: true }));
    expect(await verifyTurnstile("tok en&x=1", "203.0.113.9")).toBe(true);
    const { url, init } = calls[0];
    expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(init.method).toBe("POST");
    const body = new URLSearchParams(String(init.body));
    expect(body.get("response")).toBe("tok en&x=1"); // token is encoded, cannot inject extra params
    expect(body.get("remoteip")).toBe("203.0.113.9");
    expect(body.has("secret")).toBe(true);
    expect([...body.keys()].sort()).toEqual(["remoteip", "response", "secret"]);
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });
  test("remoteip omitted for 'unknown'", async () => {
    mock(() => json({ success: true }));
    await verifyTurnstile("t", "unknown");
    expect(new URLSearchParams(String(calls[0].init.body)).has("remoteip")).toBe(false);
  });
  test("success:false, missing, string 'true', 1, null -> false", async () => {
    for (const body of [{ success: false }, {}, { success: "true" }, { success: 1 }, { success: null }, [], null, "ok"]) {
      mock(() => json(body));
      expect(await verifyTurnstile("t", "1.1.1.1"), JSON.stringify(body)).toBe(false);
    }
  });
  test("non-200 (even with success:true body) -> false", async () => {
    for (const status of [400, 403, 429, 500, 503]) {
      mock(() => json({ success: true }, status));
      expect(await verifyTurnstile("t", "1.1.1.1"), String(status)).toBe(false);
    }
  });
  test("network error / malformed JSON / empty body -> false (fail closed)", async () => {
    mock(() => { throw new TypeError("fetch failed"); });
    expect(await verifyTurnstile("t", "1.1.1.1")).toBe(false);
    mock(() => new Response("<html>nope</html>", { status: 200 }));
    expect(await verifyTurnstile("t", "1.1.1.1")).toBe(false);
    mock(() => new Response("", { status: 200 }));
    expect(await verifyTurnstile("t", "1.1.1.1")).toBe(false);
  });
  test("timeout: aborts after ~5s and fails closed", async () => {
    test.setTimeout(15_000);
    mock((_u, init) => new Promise((_res, rej) => {
      init.signal?.addEventListener("abort", () => rej(init.signal?.reason));
    }));
    const t0 = realNow();
    expect(await verifyTurnstile("t", "1.1.1.1")).toBe(false);
    const dt = realNow() - t0;
    expect(dt).toBeGreaterThan(4500);
    expect(dt).toBeLessThan(7000);
  });
  test("[FINDING] hostname / action / cdata / challenge_ts are NOT checked (token minted for another site or action is accepted)", async () => {
    mock(() => json({ success: true, hostname: "evil.example", action: "login-on-other-form", cdata: "x", challenge_ts: "2001-01-01T00:00:00Z" }));
    // If hostname/action were verified this would be false.
    expect(await verifyTurnstile("t", "1.1.1.1")).toBe(false);
  });
  test("error-codes alongside success:true still pass", async () => {
    mock(() => json({ success: true, "error-codes": ["timeout-or-duplicate"] }));
    expect(await verifyTurnstile("t", "1.1.1.1")).toBe(true);
  });
  test("max-size token (2048) and unicode token are sent without throwing", async () => {
    mock(() => json({ success: false }));
    expect(await verifyTurnstile("a".repeat(2048), "1.1.1.1")).toBe(false);
    expect(await verifyTurnstile("‮\u0000\ud800", "1.1.1.1")).toBe(false);
  });
});
