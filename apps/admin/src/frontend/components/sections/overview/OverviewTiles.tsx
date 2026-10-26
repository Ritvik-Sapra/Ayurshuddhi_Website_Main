import { StatTile } from "@/frontend/components/ui/StatTile";
import { overview } from "@/frontend/content/overview";
import { formatDateTime, formatMoney, formatTime } from "@/frontend/lib/format";

export type OverviewTilesProps = {
  now: Date;
  /** Today's visits, in time order. */
  todaysVisits: { startsAt: string; patientName: string | null }[];
  upcoming: { total: number; startsAt: string | null; patientName: string | null };
  newBookings: { thisWeek: number; lastWeek: number };
  cash: { paise: number; visits: number };
  /** Website visitors, last 7 days and the 7 before; null (tile hidden) when Vercel is not connected or fails. */
  visitors:
    | { now: { visitors: number }; before: { visitors: number } | null }
    | null
    | "loading"
    | "unavailable";
};

/**
 * Four compact tiles, five with website visitors. Five: 2 columns on phones (Cash fills the last
 * row), 3 from 640px, all 5 in one row from 1100px. Four: 2 columns, then all 4 in a row from 640px.
 * Either way no tile sits alone on a row.
 */
export function OverviewTiles({
  now,
  todaysVisits,
  upcoming,
  newBookings,
  cash,
  visitors,
}: OverviewTilesProps) {
  const { tiles } = overview;
  const nextToday = todaysVisits.find((visit) => Date.parse(visit.startsAt) > now.getTime());

  return (
    <section
      aria-label={tiles.label}
      className={`grid grid-cols-2 gap-4 ${
        visitors ? "sm:grid-cols-3 wide:grid-cols-5" : "sm:grid-cols-4"
      }`}
    >
      <StatTile
        id="visits-today"
        label={tiles.visitsToday.title}
        value={String(todaysVisits.length)}
        sentence={tiles.visitsToday.sentence(
          todaysVisits.length,
          nextToday ? { time: formatTime(nextToday.startsAt), name: nextToday.patientName } : null,
        )}
        help={tiles.visitsToday.help}
      />
      <StatTile
        id="next-7-days"
        label={tiles.upcoming.title}
        value={String(upcoming.total)}
        sentence={tiles.upcoming.sentence(
          upcoming.total,
          upcoming.startsAt
            ? { when: formatDateTime(upcoming.startsAt, now), name: upcoming.patientName }
            : null,
        )}
        help={tiles.upcoming.help}
      />
      <StatTile
        id="new-bookings"
        label={tiles.newBookings.title}
        value={String(newBookings.thisWeek)}
        sentence={tiles.newBookings.sentence(newBookings.thisWeek)}
        pill={tiles.newBookings.pill(newBookings.thisWeek, newBookings.lastWeek)}
        help={tiles.newBookings.help}
      />
      {visitors === "loading" || visitors === "unavailable" ? (
        <section
          aria-label={tiles.visitors.title}
          aria-busy={visitors === "loading"}
          className="flex flex-col gap-2 rounded-card border border-border bg-canvas p-4"
        >
          <h3 className="text-sm font-semibold">{tiles.visitors.title}</h3>
          <div className="h-8 w-16 rounded-card bg-surface motion-safe:animate-pulse" />
          <p className="text-sm text-ink-muted">
            {visitors === "loading" ? overview.loading : overview.unavailable}
          </p>
        </section>
      ) : visitors ? (
        <StatTile
          id="website-visitors"
          label={tiles.visitors.title}
          value={String(visitors.now.visitors)}
          sentence={tiles.visitors.sentence(visitors.now.visitors)}
          pill={tiles.visitors.pill(visitors.now.visitors, visitors.before?.visitors ?? null)}
          help={tiles.visitors.help}
        />
      ) : null}
      <StatTile
        id="cash-expected"
        label={tiles.cash.title}
        value={formatMoney(cash.paise)}
        sentence={tiles.cash.sentence(cash.paise, cash.visits)}
        help={tiles.cash.help}
        wide={visitors !== null}
      />
    </section>
  );
}
