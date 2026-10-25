import { test, expect } from "@playwright/test";

// Dynamic import: the file list is built in the main process, which lacks the react-server
// condition that "server-only" needs; the workers have it (see playwright.config.ts).
type Spam = typeof import("@/backend/services/spam");
let clientIp: Spam["clientIp"], isCaptchaError: Spam["isCaptchaError"], isRateLimited: Spam["isRateLimited"], verifyTurnstile: Spam["verifyTurnstile"];
test.beforeAll(async () => {
  ({ clientIp, isCaptchaError, isRateLimited, verifyTurnstile } = await import("@/backend/services/spam"));
});

// spam.ts imports "server-only" + backend/env.ts; both load fine here (see playwright.config.ts),
// so the REAL module is exercised. The fake clock replaces Date.now only.
const realNow = Date.now;
let clock = 1_800_000_000_000;
test.beforeEach(() => {
  clock += 3 * 60 * 60 * 1000; // a fresh 3h epoch per test; also lets the 60s sweep fire
  Date.now = () => clock;
});
test.afterEach(() => {
  Date.now = realNow;
});
const advance = (ms: number) => {
  clock += ms;
};
let n = 0;
const key = () => `k${++n}-${Math.random()}`;

test.describe("isRateLimited", () => {
  test("default: 5 pass, 6th limited", () => {
    const k = key();
    const out = Array.from({ length: 7 }, () => isRateLimited(k));
    expect(out).toEqual([false, false, false, false, false, true, true]);
  });
  test("window edge: exactly windowMs later the old hit has expired (strict <)", () => {
    const k = key();
    const lim = { max: 1, windowMs: 1000 };
    expect(isRateLimited(k, lim)).toBe(false);
    advance(999);
    expect(isRateLimited(k, lim)).toBe(true); // 999ms old hit still counts (this call is also recorded)
    advance(1000); // first hit 1999ms old, second 1000ms old -> both out of window (now - t < 1000 false)
    expect(isRateLimited(k, lim)).toBe(false);
  });
  test("keys are isolated, including odd keys", () => {
    const lim = { max: 1, windowMs: 60_000 };
    for (const k of ["", "__proto__", "constructor", "a".repeat(100_000), "\u0000", "1.2.3.4", "1.2.3.4 "]) {
      const kk = k + (k === "" ? "" : "");
      expect(isRateLimited(kk + "-iso", lim)).toBe(false);
    }
    expect(isRateLimited("x-iso", lim)).toBe(false);
    expect(isRateLimited("x-iso", lim)).toBe(true);
    expect(isRateLimited("y-iso", lim)).toBe(false);
  });
  test("blocked attempts are recorded (standard sliding window): a client retrying faster than max/window stays locked", () => {
    const k = key();
    const lim = { max: 2, windowMs: 1000 };
    isRateLimited(k, lim);
    isRateLimited(k, lim);
    expect(isRateLimited(k, lim)).toBe(true);
    for (let i = 0; i < 20; i++) {
      advance(400); // 2.5 attempts per window > max 2
      expect(isRateLimited(k, lim)).toBe(true);
    }
    advance(1001);
    expect(isRateLimited(k, lim)).toBe(false); // recovers once the client stops
  });
  test("expiry sweep: stale keys are dropped and a returning key starts fresh", () => {
    const lim = { max: 1, windowMs: 1000 };
    const ks = Array.from({ length: 2000 }, () => key());
    for (const k of ks) isRateLimited(k, lim);
    advance(61_000);
    // this call triggers the sweep (>=60s since last)
    expect(isRateLimited(key(), lim)).toBe(false);
    for (const k of ks.slice(0, 50)) expect(isRateLimited(k, lim)).toBe(false);
  });
  test("sweep does not drop a live key (long window, other keys sweeping)", () => {
    const live = key();
    const long = { max: 1, windowMs: 10 * 60_000 };
    expect(isRateLimited(live, long)).toBe(false);
    for (let i = 0; i < 5; i++) {
      advance(61_000);
      isRateLimited(key(), { max: 1, windowMs: 1000 }); // forces sweeps
    }
    expect(isRateLimited(live, long)).toBe(true); // still remembered after ~5 min
  });
  test("[FINDING-candidate] attacker-chosen distinct keys grow the map without bound within a window (memory)", () => {
    // 200k distinct keys in one 10-min window are all retained: no max-entries cap.
    const before = process.memoryUsage().heapUsed;
    for (let i = 0; i < 200_000; i++) isRateLimited(`10.${i}-mem`);
    const grownMB = (process.memoryUsage().heapUsed - before) / 1e6;
    console.log(`heap growth for 200k distinct keys: ~${grownMB.toFixed(1)} MB`);
    expect(grownMB).toBeLessThan(500);
  });
});

test.describe("clientIp", () => {
  const req = (h?: string) => new Request("http://x.test/", { headers: h === undefined ? {} : { "x-forwarded-for": h } });
  test("first XFF entry, trimmed", () => {
    expect(clientIp(req("1.2.3.4, 5.6.7.8"))).toBe("1.2.3.4");
    expect(clientIp(req("  9.9.9.9  "))).toBe("9.9.9.9");
    expect(clientIp(req())).toBe("unknown");
  });
  test("client-controlled: any string is accepted as the key (trusted only because Vercel overwrites XFF)", () => {
    expect(clientIp(req("evil-key-1"))).toBe("evil-key-1");
    expect(clientIp(req("a".repeat(8000)))).toHaveLength(8000);
    expect(clientIp(req(", 1.2.3.4"))).toBe(""); // empty first entry -> shared "" bucket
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
