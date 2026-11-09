import { expect, test } from "./support/browser";
import {
  VercelHttpError,
  safely,
  settled,
  unavailable,
} from "../../../admin/src/backend/metrics/outcome";
import {
  bookRequest,
  dailyRequest,
  topRequest,
  totalsRequest,
  type Period,
} from "../../../admin/src/backend/metrics/requests";
import { countSchema, rowsSchema } from "../../../admin/src/backend/metrics/schemas";
import { vercelUrl } from "../../../admin/src/backend/metrics/vercelUrl";
import { vercelErrors } from "../../../admin/src/frontend/content/vercelErrors";
import { vercelNotice } from "../../../admin/src/frontend/lib/vercelNotice";

// The admin Analytics tab's Vercel client: what it asks for, how it reads the answer, and what staff
// are told when it fails. Pure functions only: nothing here reaches Vercel.

const period: Period = { since: "2026-10-20", until: "2026-10-26", days: 7 };
const ids = { projectId: "prj_test", teamId: "team_test" };
const BASE = "https://api.vercel.com/v1/query/web-analytics/visits";
const url = (request: { kind: "count" | "aggregate"; params: [string, string][] }) =>
  vercelUrl(request.kind, request.params, ids).toString();

test.describe("the URL of each call", () => {
  test("totals: one count for the period", () => {
    expect(url(totalsRequest(period))).toBe(
      `${BASE}/count?projectId=prj_test&teamId=team_test&since=2026-10-20&until=2026-10-26`,
    );
  });

  test("daily: by day, from the 1st of the month when that is earlier than the period", () => {
    expect(url(dailyRequest(period))).toBe(
      `${BASE}/aggregate?projectId=prj_test&teamId=team_test&by=day&since=2026-10-01&until=2026-10-26`,
    );
    // The period starts before the month does: it keeps its own start.
    const early = { since: "2026-09-28", until: "2026-10-04", days: 7 };
    expect(url(dailyRequest(early))).toContain("since=2026-09-28&until=2026-10-04");
  });

  test("top lists: the dimension and the day as repeated `by` keys, limit 100", () => {
    for (const dimension of ["requestPath", "referrerHostname", "deviceType"] as const) {
      expect(url(topRequest(dimension, period))).toBe(
        `${BASE}/aggregate?projectId=prj_test&teamId=team_test&by=${dimension}&by=day&limit=100&since=2026-10-20&until=2026-10-26`,
      );
    }
  });

  test("booking page: a count with an encoded OData filter", () => {
    const built = vercelUrl(bookRequest(period).kind, bookRequest(period).params, ids);
    expect(built.toString()).toBe(
      `${BASE}/count?projectId=prj_test&teamId=team_test&since=2026-10-20&until=2026-10-26&filter=requestPath+eq+%27%2Fbook%27`,
    );
    expect(built.searchParams.get("filter")).toBe("requestPath eq '/book'");
  });

  test("teamId is left out when there is none", () => {
    const built = vercelUrl("count", [], { projectId: "prj_test" });
    expect(built.toString()).toBe(`${BASE}/count?projectId=prj_test`);
    expect(
      vercelUrl("count", [], { projectId: "prj_test", teamId: "" }).searchParams.has("teamId"),
    ).toBe(false);
  });

  test("a Analytics load needs at most six calls", () => {
    // totals, daily (also the month's page views), booking page, pages, referrers, devices.
    const calls = [
      totalsRequest(period),
      dailyRequest(period),
      bookRequest(period),
      topRequest("requestPath", period),
      topRequest("referrerHostname", period),
      topRequest("deviceType", period),
    ];
    expect(new Set(calls.map(url)).size).toBe(6);
  });
});

test.describe("reading the answer", () => {
  test("a count may be null or missing: it reads as 0", () => {
    expect(countSchema.parse({ data: { pageviews: 12, visitors: null } }).data).toMatchObject({
      pageviews: 12,
      visitors: 0,
    });
    expect(countSchema.parse({ data: {} }).data).toMatchObject({ pageviews: 0, visitors: 0 });
    // Fields nobody reads are ignored, whatever they hold.
    expect(
      countSchema.safeParse({ data: { pageviews: 1, visitors: 1, country: null } }).success,
    ).toBe(true);
  });

  test("rows need only what is shown; missing or null visitors read as 0", () => {
    const parsed = rowsSchema.parse({
      data: [
        { timestamp: "2026-10-20T00:00:00.000Z", visitors: 3, pageviews: 9 },
        { timestamp: "2026-10-21T00:00:00.000Z", visitors: null },
        { requestPath: "/book" },
      ],
    });
    expect(parsed.data.map((row) => row.visitors)).toEqual([3, 0, 0]);
    // pageviews is kept as sent, so "none sent" can be told from "zero".
    expect(parsed.data.map((row) => row.pageviews)).toEqual([9, undefined, undefined]);
  });

  test("an answer without `data` is still an error", () => {
    expect(countSchema.safeParse({}).success).toBe(false);
    expect(rowsSchema.safeParse({ data: "nope" }).success).toBe(false);
  });
});

test.describe("what staff are told", () => {
  const notice = (outcome: Parameters<typeof vercelNotice>[0]["outcome"], teamIdSet = true) =>
    vercelNotice({ configured: true, teamIdSet, outcome });

  test("each status has its own message", () => {
    expect(notice({ ok: false, status: 401 })).toBe(vercelErrors.denied);
    expect(notice({ ok: false, status: 403 })).toBe(vercelErrors.denied);
    expect(notice({ ok: false, status: 404 })).toBe(vercelErrors.notFound);
    expect(notice({ ok: false, status: 402 })).toBe(vercelErrors.plan);
    expect(notice({ ok: false, status: 429 })).toBe(vercelErrors.rateLimit);
    for (const status of [500, 503, 400, null]) {
      expect(notice({ ok: false, status }), String(status)).toBe(vercelErrors.other);
    }
  });

  test("the messages say what to check, and carry no secret", () => {
    expect(vercelErrors.denied).toBe(
      "Vercel refused access. Check the token and its team scope, and VERCEL_TEAM_ID.",
    );
    expect(vercelErrors.notFound).toBe(
      "Project not found. Check VERCEL_PROJECT_ID and VERCEL_TEAM_ID.",
    );
    expect(vercelErrors.plan).toBe("Not available on this Vercel plan.");
    expect(vercelErrors.rateLimit).toBe("Vercel rate limit, try again shortly.");
  });

  test("a 403 or 404 without VERCEL_TEAM_ID adds the hint about it", () => {
    for (const status of [403, 404]) {
      expect(notice({ ok: false, status }, false)).toContain(vercelErrors.teamHint);
      expect(notice({ ok: false, status }, true)).not.toContain(vercelErrors.teamHint);
    }
    expect(notice({ ok: false, status: 429 }, false)).toBe(vercelErrors.rateLimit);
  });

  test("not connected wins, and a loaded section has no notice", () => {
    expect(
      vercelNotice({ configured: false, teamIdSet: true, outcome: { ok: false, status: 403 } }),
    ).toBe(vercelErrors.notConnected);
    expect(notice({ ok: true })).toBeNull();
  });
});

test.describe("failures", () => {
  test("only the error name and the status are logged", async () => {
    const lines: unknown[][] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => void lines.push(args);
    try {
      const result = await safely(async () => {
        throw new VercelHttpError(403);
      });
      expect(result).toEqual({ ok: false, status: 403 });
      await safely(async () => {
        throw new TypeError("fetch failed for https://api.vercel.com/x?token=secret");
      });
    } finally {
      console.error = original;
    }
    expect(lines).toEqual([
      ["[metrics] unavailable: VercelHttpError status=403"],
      ["[metrics] unavailable: TypeError status=none"],
    ]);
  });

  test("one failed call does not take the others down", async () => {
    const results = await Promise.all([
      settled(Promise.resolve({ ok: true as const, data: 1 })),
      settled(Promise.reject(new Error("boom")) as Promise<never>),
      settled(safely(async () => 3)),
      settled(
        safely(async () => {
          throw new VercelHttpError(429);
        }),
      ),
    ]);
    expect(results).toEqual([
      { ok: true, data: 1 },
      unavailable,
      { ok: true, data: 3 },
      { ok: false, status: 429 },
    ]);
  });
});
