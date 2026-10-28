import { expect, test, type APIRequestContext } from "@playwright/test";
import postgres from "postgres";

// The shared, database-backed rate limiter (backend/services/rateLimit.ts), seen through
// POST /api/contact: five requests per IP and per email every ten minutes, counted in Postgres,
// keyed on x-real-ip (never the client's x-forwarded-for). Guests get a 401 from the endpoint once
// the limiter has let them through, so "not limited" is a 401 here and "limited" a 429.

const randomIp = () =>
  `10.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
const uniqueEmail = () => `limit-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

function contact(
  request: APIRequestContext,
  { email, headers }: { email: string; headers: Record<string, string> },
) {
  return request.post("/api/contact", {
    headers,
    data: {
      fullName: "Limit Tester",
      email,
      subject: "General Inquiry",
      message: "Checking the rate limiter, please ignore.",
      turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
    },
  });
}

test.describe("rate limiter", () => {
  test("the sixth request from one IP in a window is refused; another IP is not", async ({
    request,
  }) => {
    const headers = { "x-real-ip": randomIp() };
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await contact(request, { email: uniqueEmail(), headers })).status());
    }
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
    const other = await contact(request, {
      email: uniqueEmail(),
      headers: { "x-real-ip": randomIp() },
    });
    expect(other.status()).toBe(401);
  });

  test("the sixth request for one email is refused, whichever IPs send them", async ({
    request,
  }) => {
    const email = uniqueEmail();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      statuses.push(
        (await contact(request, { email, headers: { "x-real-ip": randomIp() } })).status(),
      );
    }
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
  });

  test("a changing x-forwarded-for does not give a new allowance", async ({ request }) => {
    const realIp = randomIp();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const headers = { "x-real-ip": realIp, "x-forwarded-for": randomIp() };
      statuses.push((await contact(request, { email: uniqueEmail(), headers })).status());
    }
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
  });

  test("counters are stored under hashes: no IP or email sits readable in the table", async ({
    request,
  }) => {
    const ip = randomIp();
    const email = uniqueEmail();
    await contact(request, { email, headers: { "x-real-ip": ip } });
    // Connected inside the test: with fullyParallel a file-level connection would be closed under it.
    const sql = postgres("postgres://postgres:postgres@127.0.0.1:54330/postgres", { max: 1 });
    let rows: { key: string }[];
    try {
      rows = await sql<{ key: string }[]>`select key from rate_limits where key like 'contact:%'`;
    } finally {
      await sql.end();
    }
    expect(rows.length).toBeGreaterThan(0);
    for (const { key } of rows) {
      expect(key).toMatch(/^contact:[0-9a-f]{64}$/);
      expect(key).not.toContain(ip);
      expect(key).not.toContain("@");
    }
  });
});
