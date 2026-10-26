import type { Metadata } from "next";
import { requireAdmin } from "@/backend/auth/requireAdmin";
import {
  getCashExpected,
  getRecentMessages,
  getBookingsPerDay,
  getBookingsWeekly,
  getTodaysVisits,
  getUpcoming,
} from "@/backend/queries/overview";
import { Suspense } from "react";
import { OverviewTilesLoader } from "@/app/(admin)/_sections/OverviewTilesLoader";
import { NeedsAttention } from "@/frontend/components/sections/overview/NeedsAttention";
import { OverviewTiles } from "@/frontend/components/sections/overview/OverviewTiles";
import { DailyChart } from "@/frontend/components/sections/overview/DailyChart";
import { PageHeader } from "@/frontend/components/ui/PageHeader";
import { overview } from "@/frontend/content/overview";
import { dayPart, formatToday } from "@/frontend/lib/format";

export const metadata: Metadata = { title: overview.title };

export default async function OverviewPage() {
  const admin = await requireAdmin();
  const now = new Date();
  // One Promise.all for our own database (the website-visitor tile streams in on its own below).
  const [todaysVisits, upcoming, newBookings, cash, perDay, recentMessages] = await Promise.all([
    getTodaysVisits(),
    getUpcoming(),
    getBookingsWeekly(),
    getCashExpected(),
    getBookingsPerDay(),
    getRecentMessages(),
  ]);
  const tiles = { now, todaysVisits, upcoming, newBookings, cash };

  return (
    <>
      <PageHeader
        title={`${overview.greeting[dayPart(now)]}, ${admin.firstName}`}
        intro={formatToday(now)}
      />
      <NeedsAttention now={now} visits={todaysVisits} messages={recentMessages} />
      <Suspense fallback={<OverviewTiles {...tiles} visitors="loading" />}>
        <OverviewTilesLoader {...tiles} />
      </Suspense>
      <DailyChart days={perDay} now={now} chart={overview.chart} />
    </>
  );
}
