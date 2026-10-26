import "server-only";
import { cache } from "react";
import type { z } from "zod";
import { env } from "@/backend/env";
import { VercelHttpError, safely, unavailable, type Result } from "@/backend/metrics/result";
import { countSchema, rowsSchema } from "@/backend/metrics/schemas";
import {
  bookRequest,
  dailyRequest,
  monthStartOf,
  topRequest,
  totalsRequest,
  type Period,
  type VercelRequest,
} from "@/backend/metrics/requests";
import { vercelUrl } from "@/backend/metrics/vercelUrl";
import { TIMEOUTS } from "@/backend/timeout";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";

/**
 * Website traffic from Vercel Web Analytics. Both endpoints only return production traffic by
 * default, so no environment filter is sent. Days are YYYY-MM-DD in clinic time (Vercel reads them
 * as UTC dates, so a day can be off by a few hours at its edges).
 */
/** Answers are kept five minutes, per URL (so per period): a page reload does not ask Vercel again. */
const CACHE_MS = 5 * 60_000;
const CACHE_MAX_ENTRIES = 50;

export const vercelConfigured = Boolean(env.VERCEL_API_TOKEN && env.VERCEL_PROJECT_ID);
/** Whether VERCEL_TEAM_ID is set: without it a team's project answers 403 or 404. */
export const vercelTeamIdSet = Boolean(env.VERCEL_TEAM_ID);

/**
 * Our own small cache, not Next's data cache: a fetch with `next: { revalidate }` takes a lock per
 * URL and a cache write that the response waits for, and a stalled write (or lock) holds every
 * request that needs it. This cache is plain memory per server instance: a finished answer for
 * five minutes, and one request in flight per URL that the others share. Failures are not kept.
 */
const answers = new Map<string, { at: number; data: unknown }>();
const inFlight = new Map<string, Promise<unknown>>();

function remember(key: string, data: unknown) {
  answers.set(key, { at: Date.now(), data });
  // Oldest first (Map keeps insertion order): drop what is no longer needed.
  while (answers.size > CACHE_MAX_ENTRIES) answers.delete(answers.keys().next().value as string);
}

async function call<S extends z.ZodType>(
  { kind, params }: VercelRequest,
  schema: S,
): Promise<Result<z.infer<S>>> {
  const {
    VERCEL_API_TOKEN: token,
    VERCEL_PROJECT_ID: projectId,
    VERCEL_TEAM_ID: teamId,
    VERCEL_API_BASE_URL: base,
  } = env;
  if (!token || !projectId) return unavailable;

  const url = vercelUrl(
    kind,
    params,
    { projectId, teamId },
    base ? `${base}/v1/query/web-analytics/visits` : undefined,
  );
  const key = url.toString();
  const kept = answers.get(key);
  if (kept && Date.now() - kept.at < CACHE_MS) return { ok: true, data: kept.data as z.infer<S> };

  // The token is never part of the key, the log or the error.
  return safely(async () => {
    let request = inFlight.get(key);
    if (!request) {
      request = (async () => {
        const response = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(TIMEOUTS.vercel),
          cache: "no-store",
        });
        if (!response.ok) throw new VercelHttpError(response.status);
        const data = schema.parse(await response.json());
        remember(key, data);
        return data;
      })().finally(() => inFlight.delete(key));
      inFlight.set(key, request);
    }
    return (await request) as z.infer<S>;
  });
}

export type { Period };

/** The last `days` clinic days: today and the days - 1 before it. (Vercel's own "Last 7 Days" starts 9 days ago, so its numbers can run a little higher.) */
export const periodOf = (days: number): Period => {
  const until = clinicToday();
  return { since: addDays(until, 1 - days), until, days };
};

/** Unique visitors and page views in the period. */
export async function getVisitorTotals(period: Period) {
  const result = await call(totalsRequest(period), countSchema);
  return result.ok ? { ok: true as const, data: { now: result.data.data, before: null } } : result;
}

/**
 * Visitors on each day of the period, oldest first (days Vercel has no row for count as 0), and
 * the page views since the 1st of the clinic month (what the plan's allowance counts). One call
 * covers both: it starts on the 1st when that is earlier than the period. `monthPageviews` is null
 * when Vercel sent no page views at all.
 */
const dailyVisitors = cache(
  async (periodSince: string, periodUntil: string, periodDays: number) => {
    const period: Period = { since: periodSince, until: periodUntil, days: periodDays };
    const monthStart = monthStartOf(period);
    const result = await call(dailyRequest(period), rowsSchema);
    if (!result.ok) return result;

    const visitors = new Map<string, number>();
    let monthPageviews = 0;
    let sawPageviews = false;
    for (const row of result.data.data) {
      if (typeof row.timestamp !== "string") continue;
      const day = row.timestamp.slice(0, 10);
      visitors.set(day, row.visitors);
      if (typeof row.pageviews === "number") sawPageviews = true;
      if (day >= monthStart) monthPageviews += row.pageviews ?? 0;
    }
    const days = Array.from({ length: period.days }, (_, index) => addDays(period.since, index));
    return {
      ok: true as const,
      data: {
        daily: days.map((day) => ({ day, total: visitors.get(day) ?? 0 })),
        monthPageviews: sawPageviews || result.data.data.length === 0 ? monthPageviews : null,
      },
    };
  },
);

/** Shared by every section that needs it in one request (React `cache`: one call, however many readers). */
export const getDailyVisitors = (period: Period) =>
  dailyVisitors(period.since, period.until, period.days);

/**
 * Visitors per value of one dimension, biggest first. A plain grouped query undercounts (Vercel
 * counts a visitor once per day), so this groups by day as well and adds the days up: that gives
 * the same numbers as the dashboard. "Others" (rows past the limit) is left out.
 */
export async function getTopBy(
  dimension: "requestPath" | "referrerHostname" | "deviceType",
  period: Period,
) {
  const result = await call(topRequest(dimension, period), rowsSchema);
  if (!result.ok) return result;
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
  const result = await call(bookRequest(period), countSchema);
  return result.ok ? { ok: true as const, data: result.data.data.visitors } : result;
}
