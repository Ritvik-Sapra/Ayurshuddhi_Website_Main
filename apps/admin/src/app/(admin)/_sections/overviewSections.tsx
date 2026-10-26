import { unstable_rethrow } from "next/navigation";
import { cache, Suspense, type ReactNode } from "react";
import { settled } from "@/backend/metrics/result";
import { getVisitorTotals, periodOf } from "@/backend/metrics/vercel";
import {
  getBookingsPerDay,
  getBookingsWeekly,
  getCashExpected,
  getRecentMessages,
  getTodaysVisits,
  getUpcoming,
} from "@/backend/queries/overview";
import { TIMEOUTS, withTimeout } from "@/backend/timeout";
import { NeedsAttention } from "@/frontend/components/sections/overview/NeedsAttention";
import { DailyChart } from "@/frontend/components/sections/overview/DailyChart";
import { OverviewTiles } from "@/frontend/components/sections/overview/OverviewTiles";
import { InfoPanel } from "@/frontend/components/ui/InfoPanel";
import { overview } from "@/frontend/content/overview";

/**
 * The Overview, one independent part at a time. Every part is its own async component under its
 * own Suspense boundary and loads through `section()`, which is also its error boundary: a part
 * that fails or takes longer than 5 s shows a short message and logs one line, and every other
 * part renders as usual. So the page always finishes, whatever one query or call does.
 */

/** Today's visits feed two parts: one query per request, however many ask. */
const todaysVisits = cache(() => getTodaysVisits());

type Loaded<T> = { ok: true; data: T } | { ok: false };

async function section<T>(name: string, load: () => Promise<T>): Promise<Loaded<T>> {
  const start = Date.now();
  try {
    const data = await withTimeout(load(), TIMEOUTS.section, `overview ${name}`);
    console.info(`[overview] ${name} ok ${Date.now() - start}ms`);
    return { ok: true, data };
  } catch (error) {
    unstable_rethrow(error);
    // The error name only: no query text, no values, no message.
    console.error(
      `[overview] ${name} failed ${error instanceof Error ? error.name : "unknown"} ${Date.now() - start}ms`,
    );
    return { ok: false };
  }
}

function Unavailable({ title }: { title: string }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <InfoPanel>
        <p>{overview.unavailable}</p>
      </InfoPanel>
    </section>
  );
}

export async function AttentionSection({ now }: { now: Date }) {
  const result = await section("attention", () =>
    Promise.all([todaysVisits(), getRecentMessages()]),
  );
  if (!result.ok) return <Unavailable title={overview.attention.title} />;
  const [visits, messages] = result.data;
  return <NeedsAttention now={now} visits={visits} messages={messages} />;
}

/** The website-visitor number, which comes from Vercel and may be slow: the tiles show without it first. */
async function TilesWithVisitors(
  props: Parameters<typeof OverviewTiles>[0] extends infer P ? Omit<P & object, "visitors"> : never,
) {
  const visitors = await settled(getVisitorTotals(periodOf(7)));
  return <OverviewTiles {...props} visitors={visitors.ok ? visitors.data : "unavailable"} />;
}

export async function TilesSection({ now }: { now: Date }): Promise<ReactNode> {
  const result = await section("tiles", () =>
    Promise.all([todaysVisits(), getUpcoming(), getBookingsWeekly(), getCashExpected()]),
  );
  if (!result.ok) return <Unavailable title={overview.tiles.label} />;
  const [visits, upcoming, newBookings, cash] = result.data;
  const tiles = { now, todaysVisits: visits, upcoming, newBookings, cash };
  return (
    <Suspense fallback={<OverviewTiles {...tiles} visitors="loading" />}>
      <TilesWithVisitors {...tiles} />
    </Suspense>
  );
}

export async function ChartSection({ now }: { now: Date }) {
  const result = await section("chart", () => getBookingsPerDay());
  if (!result.ok) return <Unavailable title={overview.chart.title} />;
  return <DailyChart days={result.data} now={now} chart={overview.chart} />;
}
