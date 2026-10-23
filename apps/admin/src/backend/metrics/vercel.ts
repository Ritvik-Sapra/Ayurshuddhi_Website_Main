import "server-only";
import { z } from "zod";
import { env } from "@/backend/env";
import { safely, unavailable, type Result } from "@/backend/metrics/result";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";

/**
 * Website traffic from Vercel Web Analytics. Both endpoints only return production traffic by
 * default, so no environment filter is sent. Days are YYYY-MM-DD in clinic time (Vercel reads them
 * as UTC dates, so a day can be off by a few hours at its edges).
 */
const BASE = "https://api.vercel.com/v1/query/web-analytics/visits";
const TIMEOUT_MS = 5_000;

export const vercelConfigured = Boolean(env.VERCEL_API_TOKEN && env.VERCEL_PROJECT_ID);

const countSchema = z.object({
  data: z.object({ pageviews: z.number(), visitors: z.number() }),
});
const rowsSchema = z.object({
  data: z.array(z.looseObject({ pageviews: z.number(), visitors: z.number() })),
});

async function call<S extends z.ZodType>(
  kind: "count" | "aggregate",
  params: [string, string][],
  schema: S,
  quiet = false,
): Promise<Result<z.infer<S>>> {
  const { VERCEL_API_TOKEN: token, VERCEL_PROJECT_ID: projectId, VERCEL_TEAM_ID: teamId } = env;
  if (!token || !projectId) return unavailable;

  return safely(async () => {
    const url = new URL(`${BASE}/${kind}`);
    url.searchParams.set("projectId", projectId);
    if (teamId) url.searchParams.set("teamId", teamId);
    for (const [key, value] of params) url.searchParams.append(key, value);

    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      // Live: every page view asks Vercel again, so the numbers are never older than Vercel's own.
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Vercel answered ${response.status}`);
    return schema.parse(await response.json());
  }, quiet);
}

export type Period = { since: string; until: string; days: number };

/** `days` buckets of clinic days ending on `endsOn`, oldest first. */
function periodEndingOn(days: number, endsOn: string): Period {
  return { since: addDays(endsOn, 1 - days), until: endsOn, days };
}

/**
 * Exactly the last N clinic days: today and the N - 1 days before it. (Vercel's own dashboard
 * runs its "Last 7 Days" from 9 days ago, so its numbers can be a little higher than ours.)
 */
export const periodOf = (days: number) => periodEndingOn(days, clinicToday());

const dates = ({ since, until }: Period): [string, string][] => [
  ["since", since],
  ["until", until],
];

const count = (period: Period, filter?: string, quiet = false) =>
  call(
    "count",
    [...dates(period), ...(filter ? ([["filter", filter]] as [string, string][]) : [])],
    countSchema,
    quiet,
  );

const aggregate = (by: string, period: Period) =>
  call("aggregate", [["by", by], ...dates(period)], rowsSchema);

/**
 * Unique visitors and page views in the period, and in the period of the same length right before
 * it (`before` is null when Vercel cannot answer for that older period, e.g. past the plan's
 * reporting window; the numbers for the period itself still show).
 */
export async function getVisitorTotals(period: Period) {
  const earlier = periodEndingOn(period.days, addDays(period.since, -1));
  const [now, before] = await Promise.all([count(period), count(earlier, undefined, true)]);
  if (!now.ok) return unavailable;
  return {
    ok: true as const,
    data: { now: now.data.data, before: before.ok ? before.data.data : null },
  };
}

/** Visitors on each day of the period, oldest first; days Vercel has no row for count as 0. */
export async function getDailyVisitors(period: Period) {
  const result = await aggregate("day", period);
  if (!result.ok) return unavailable;
  const byDay = new Map<string, number>();
  for (const row of result.data.data) {
    if (typeof row.timestamp === "string") byDay.set(row.timestamp.slice(0, 10), row.visitors);
  }
  const days = Array.from({ length: period.days }, (_, index) => addDays(period.since, index));
  return { ok: true as const, data: days.map((day) => ({ day, total: byDay.get(day) ?? 0 })) };
}

/**
 * Visitors per value of one dimension, biggest first. A plain grouped query undercounts (Vercel
 * counts a visitor once per day), so this groups by day as well and adds the days up: that gives
 * the same numbers as the dashboard. "Others" (rows past the limit) is left out.
 */
export async function getTopBy(
  dimension:
    | "route"
    | "requestPath"
    | "referrerHostname"
    | "deviceType"
    | "country"
    | "browserName"
    | "osName",
  period: Period,
) {
  const result = await call(
    "aggregate",
    [["by", dimension], ["by", "day"], ["limit", "100"], ...dates(period)],
    rowsSchema,
  );
  if (!result.ok) return unavailable;
  const totals = new Map<string | null, number>();
  for (const row of result.data.data) {
    const value = row[dimension];
    if (value === "Others") continue;
    const name = typeof value === "string" ? value : null;
    totals.set(name, (totals.get(name) ?? 0) + row.visitors);
  }
  const rows = [...totals].map(([name, visitors]) => ({ name, visitors }));
  return { ok: true as const, data: rows.sort((a, b) => b.visitors - a.visitors) };
}

/** Unique visitors who opened the booking page in the period. */
export async function getBookPageVisitors(period: Period) {
  const result = await count(period, "requestPath eq '/book'");
  return result.ok ? { ok: true as const, data: result.data.data.visitors } : unavailable;
}

/** Page views since the 1st of the current clinic month (what the plan's allowance counts). */
export async function getMonthPageviews() {
  const today = clinicToday();
  const result = await count({ since: `${today.slice(0, 8)}01`, until: today, days: 0 });
  return result.ok ? { ok: true as const, data: result.data.data.pageviews } : unavailable;
}
