import type { Metadata } from "next";
import { z } from "zod";
import { requireAdmin } from "@/backend/auth/requireAdmin";
import {
  getBookPageVisitors,
  getDailyVisitors,
  getMonthPageviews,
  getTopBy,
  getVisitorTotals,
  periodOf,
  vercelConfigured,
} from "@/backend/metrics/vercel";
import { getAccounts, getBookingsMade, getDatabaseSizeMb } from "@/backend/queries/analytics";
import { AccountsDatabase } from "@/frontend/components/sections/analytics/AccountsDatabase";
import { Allowance } from "@/frontend/components/sections/analytics/Allowance";
import { Funnel } from "@/frontend/components/sections/analytics/Funnel";
import { WebsiteVisitors } from "@/frontend/components/sections/analytics/WebsiteVisitors";
import { PageHeader } from "@/frontend/components/ui/PageHeader";
import { Tabs } from "@/frontend/components/ui/Tabs";
import { analytics } from "@/frontend/content/analytics";
import { listHref } from "@/frontend/lib/links";

export const metadata: Metadata = { title: analytics.title };

const searchSchema = z.object({ days: z.enum(["7", "30"]).catch("7") });

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const days = Number(searchSchema.parse(await searchParams).days);
  const period = periodOf(days);
  const now = new Date();

  // Independent sources, loaded together; each one that fails only hides its own section.
  const top = (dimension: Parameters<typeof getTopBy>[0]) => getTopBy(dimension, period);
  const [
    totals,
    daily,
    pages,
    referrers,
    countries,
    devices,
    browsers,
    systems,
    bookVisitors,
    monthViews,
    bookings,
    accounts,
    size,
  ] = await Promise.all([
    getVisitorTotals(period),
    getDailyVisitors(period),
    top("requestPath"),
    top("referrerHostname"),
    top("country"),
    top("deviceType"),
    top("browserName"),
    top("osName"),
    getBookPageVisitors(period),
    getMonthPageviews(),
    getBookingsMade(period.days),
    getAccounts(days),
    getDatabaseSizeMb(),
  ]);

  const web =
    totals.ok &&
    daily.ok &&
    pages.ok &&
    referrers.ok &&
    countries.ok &&
    devices.ok &&
    browsers.ok &&
    systems.ok
      ? {
          totals: totals.data,
          daily: daily.data,
          pages: pages.data,
          referrers: referrers.data,
          countries: countries.data,
          devices: devices.data,
          browsers: browsers.data,
          systems: systems.data,
        }
      : null;
  const funnel =
    bookVisitors.ok && bookings.ok
      ? { visitors: bookVisitors.data, bookings: bookings.data }
      : null;
  const vercelNotice = (loaded: unknown) =>
    !vercelConfigured ? analytics.notConnected : loaded ? null : analytics.unavailable;

  return (
    <>
      <PageHeader title={analytics.title} intro={analytics.intro} />
      <Tabs
        label={analytics.periodLabel}
        activeKey={String(days)}
        items={(["7", "30"] as const).map((key) => ({
          key,
          label: analytics.periods[key],
          href: listHref("/analytics", { days: key }),
        }))}
      />
      <WebsiteVisitors data={web} notice={vercelNotice(web)} now={now} days={days} />
      <Funnel data={funnel} notice={vercelNotice(funnel)} />
      <AccountsDatabase
        accounts={accounts.ok ? accounts.data : null}
        databaseMb={size.ok ? size.data : null}
        days={days}
      />
      <Allowance
        used={monthViews.ok ? monthViews.data : null}
        notice={vercelNotice(monthViews.ok)}
      />
      <p className="text-sm text-ink-muted">
        {analytics.footer}{" "}
        <a
          href="https://vercel.com/dashboard"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          {analytics.openVercel}
        </a>
      </p>
    </>
  );
}
