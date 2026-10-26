import { getBookingsMade } from "@/backend/queries/analytics";
import {
  getBookPageVisitors,
  getDailyVisitors,
  getTopBy,
  getVisitorTotals,
  vercelConfigured,
  vercelTeamIdSet,
  type Period,
} from "@/backend/metrics/vercel";
import { settled, type Result } from "@/backend/metrics/result";
import { Allowance } from "@/frontend/components/sections/analytics/Allowance";
import { Funnel } from "@/frontend/components/sections/analytics/Funnel";
import {
  WebsiteVisitors,
  type Block,
} from "@/frontend/components/sections/analytics/WebsiteVisitors";
import { analytics } from "@/frontend/content/analytics";
import { vercelErrors } from "@/frontend/content/vercelErrors";
import { vercelNotice } from "@/frontend/lib/vercelNotice";

/**
 * The Vercel-backed parts of the Analytics page. Each is its own async component under its own
 * Suspense boundary, and each part inside loads and fails on its own, so a slow or failed call
 * hides nothing but itself and never holds back the first byte of the page.
 */

const noticeFor = (result: Result<unknown>) =>
  vercelNotice({
    configured: vercelConfigured,
    teamIdSet: vercelTeamIdSet,
    outcome: result.ok ? { ok: true } : { ok: false, status: result.status },
  });

function block<T>(result: Result<T>): Block<T> {
  return result.ok
    ? { data: result.data, notice: null }
    : { data: null, notice: noticeFor(result) ?? vercelErrors.other };
}

export async function VisitorsSection({
  period,
  now,
  days,
}: {
  period: Period;
  now: Date;
  days: number;
}) {
  const [totals, daily, pages, referrers, devices] = await Promise.all([
    settled(getVisitorTotals(period)),
    settled(getDailyVisitors(period)),
    settled(getTopBy("requestPath", period)),
    settled(getTopBy("referrerHostname", period)),
    settled(getTopBy("deviceType", period)),
  ]);
  return (
    <WebsiteVisitors
      totals={block(totals)}
      daily={block(daily.ok ? { ok: true, data: daily.data.daily } : daily)}
      pages={block(pages)}
      referrers={block(referrers)}
      devices={block(devices)}
      now={now}
      days={days}
    />
  );
}

export async function FunnelSection({ period }: { period: Period }) {
  const [visitors, bookings] = await Promise.all([
    settled(getBookPageVisitors(period)),
    getBookingsMade(period.days),
  ]);
  const data =
    visitors.ok && bookings.ok ? { visitors: visitors.data, bookings: bookings.data } : null;
  const notice = !visitors.ok ? noticeFor(visitors) : bookings.ok ? null : analytics.unavailable;
  return <Funnel data={data} notice={notice} />;
}

export async function AllowanceSection({ period }: { period: Period }) {
  // The same call as the chart's (one request, shared): it reaches back to the 1st of the month.
  const daily = await settled(getDailyVisitors(period));
  const used = daily.ok ? daily.data.monthPageviews : null;
  const notice = daily.ok ? (used === null ? vercelErrors.other : null) : noticeFor(daily);
  return <Allowance used={used} notice={notice} />;
}
