import { StatTile } from "@/frontend/components/ui/StatTile";
import { overview } from "@/frontend/content/overview";
import { formatDateTime, formatMoney, formatTime } from "@/frontend/lib/format";

type OverviewTilesProps = {
  now: Date;
  /** Today's visits, in time order. */
  todaysVisits: { startsAt: string; patientName: string | null }[];
  upcoming: { total: number; startsAt: string | null; patientName: string | null };
  requests: { thisWeek: number; lastWeek: number };
  cash: { paise: number; visits: number };
};

/** Exactly four compact tiles: 2 columns on phones and under 900px, 4 columns above. */
export function OverviewTiles({ now, todaysVisits, upcoming, requests, cash }: OverviewTilesProps) {
  const { tiles } = overview;
  const nextToday = todaysVisits.find((visit) => Date.parse(visit.startsAt) > now.getTime());

  return (
    <section aria-label={tiles.label} className="grid grid-cols-2 gap-4 tile:grid-cols-4">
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
        id="new-requests"
        label={tiles.requests.title}
        value={String(requests.thisWeek)}
        sentence={tiles.requests.sentence(requests.thisWeek)}
        pill={tiles.requests.pill(requests.thisWeek, requests.lastWeek)}
        help={tiles.requests.help}
      />
      <StatTile
        id="cash-expected"
        label={tiles.cash.title}
        value={formatMoney(cash.paise)}
        sentence={tiles.cash.sentence(cash.paise, cash.visits)}
        help={tiles.cash.help}
      />
    </section>
  );
}
