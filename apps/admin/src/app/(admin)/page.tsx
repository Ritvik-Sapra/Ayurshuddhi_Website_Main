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
import { getVisitorTotals, periodOf } from "@/backend/metrics/vercel";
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
  const [todaysVisits, upcoming, newBookings, cash, perDay, recentMessages, visitors] =
    await Promise.all([
      getTodaysVisits(),
      getUpcoming(),
      getBookingsWeekly(),
      getCashExpected(),
      getBookingsPerDay(),
      getRecentMessages(),
      getVisitorTotals(periodOf(7)),
    ]);

  return (
    <>
      <PageHeader
        title={`${overview.greeting[dayPart(now)]}, ${admin.firstName}`}
        intro={formatToday(now)}
      />
      <NeedsAttention now={now} visits={todaysVisits} messages={recentMessages} />
      <OverviewTiles
        now={now}
        todaysVisits={todaysVisits}
        upcoming={upcoming}
        newBookings={newBookings}
        cash={cash}
        visitors={visitors.ok ? visitors.data : null}
      />
      <DailyChart days={perDay} now={now} chart={overview.chart} />
    </>
  );
}
