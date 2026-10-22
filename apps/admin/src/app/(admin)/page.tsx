import type { Metadata } from "next";
import { requireAdmin } from "@/backend/auth/requireAdmin";
import {
  getCashExpected,
  getRecentMessages,
  getRequestsPerDay,
  getRequestsWeekly,
  getTodaysVisits,
  getUpcoming,
  getWaitingRequests,
} from "@/backend/queries/overview";
import { NeedsAttention } from "@/frontend/components/sections/overview/NeedsAttention";
import { OverviewTiles } from "@/frontend/components/sections/overview/OverviewTiles";
import { RequestsChart } from "@/frontend/components/sections/overview/RequestsChart";
import { PageHeader } from "@/frontend/components/ui/PageHeader";
import { overview } from "@/frontend/content/overview";
import { dayPart, formatToday } from "@/frontend/lib/format";

export const metadata: Metadata = { title: overview.title };

export default async function OverviewPage() {
  const admin = await requireAdmin();
  const now = new Date();
  const [todaysVisits, upcoming, requests, cash, perDay, waitingRequests, recentMessages] =
    await Promise.all([
      getTodaysVisits(),
      getUpcoming(),
      getRequestsWeekly(),
      getCashExpected(),
      getRequestsPerDay(),
      getWaitingRequests(),
      getRecentMessages(),
    ]);

  return (
    <>
      <PageHeader
        title={`${overview.greeting[dayPart(now)]}, ${admin.firstName}`}
        intro={formatToday(now)}
      />
      <NeedsAttention
        now={now}
        visits={todaysVisits}
        requests={waitingRequests}
        messages={recentMessages}
      />
      <OverviewTiles
        now={now}
        todaysVisits={todaysVisits}
        upcoming={upcoming}
        requests={requests}
        cash={cash}
      />
      <RequestsChart days={perDay} now={now} />
    </>
  );
}
