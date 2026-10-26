import type { VercelKind } from "./vercelUrl";

/** One planned Vercel call: which endpoint and its query parameters (project and team ids are added when it is sent). */
export type VercelRequest = { kind: VercelKind; params: [string, string][] };

export type Period = { since: string; until: string; days: number };

const dates = ({ since, until }: Pick<Period, "since" | "until">): [string, string][] => [
  ["since", since],
  ["until", until],
];

/** First day of the month `period.until` falls in (YYYY-MM-01). */
export const monthStartOf = (period: Period) => `${period.until.slice(0, 8)}01`;

/** Totals for the period: one count. */
export const totalsRequest = (period: Period): VercelRequest => ({
  kind: "count",
  params: dates(period),
});

/** Visitors and page views per day, from the earlier of the period's start and the 1st of the month. */
export const dailyRequest = (period: Period): VercelRequest => {
  const monthStart = monthStartOf(period);
  const since = monthStart < period.since ? monthStart : period.since;
  return { kind: "aggregate", params: [["by", "day"], ...dates({ since, until: period.until })] };
};

/** Visitors per value of one dimension, per day (the days are added up afterwards). */
export const topRequest = (
  dimension: "requestPath" | "referrerHostname" | "deviceType",
  period: Period,
): VercelRequest => ({
  kind: "aggregate",
  params: [["by", dimension], ["by", "day"], ["limit", "100"], ...dates(period)],
});

/** Visitors who opened the booking page: a count with a filter. */
export const bookRequest = (period: Period): VercelRequest => ({
  kind: "count",
  params: [...dates(period), ["filter", "requestPath eq '/book'"]],
});
