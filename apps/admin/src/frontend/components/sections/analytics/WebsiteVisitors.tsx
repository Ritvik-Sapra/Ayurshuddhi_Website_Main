import { AnalyticsSection } from "@/frontend/components/sections/analytics/AnalyticsSection";
import { DailyChart } from "@/frontend/components/sections/overview/DailyChart";
import { ProgressBar } from "@/frontend/components/ui/ProgressBar";
import { StatTile } from "@/frontend/components/ui/StatTile";
import {
  analytics,
  countryName,
  deviceName,
  pageName,
  referrerName,
} from "@/frontend/content/analytics";

type Row = { name: string | null; visitors: number };

export type WebsiteVisitorsData = {
  totals: {
    now: { visitors: number; pageviews: number };
    before: { visitors: number; pageviews: number } | null;
  };
  daily: { day: string; total: number }[];
  pages: Row[];
  referrers: Row[];
  countries: Row[];
  devices: Row[];
  browsers: Row[];
  systems: Row[];
};

type WebsiteVisitorsProps = {
  /** null: the numbers could not be loaded, `notice` says why. */
  data: WebsiteVisitorsData | null;
  notice: string | null;
  now: Date;
  /** Length of the chosen period, 7 or 30. */
  days: number;
};

/** Names can repeat ("l.facebook.com" and "facebook.com"): add them up, biggest first. */
function top(rows: Row[], nameOf: (name: string | null) => string, limit: number) {
  const merged = new Map<string, number>();
  for (const row of rows) {
    const name = nameOf(row.name);
    merged.set(name, (merged.get(name) ?? 0) + row.visitors);
  }
  return [...merged].sort((a, b) => b[1] - a[1]).slice(0, limit);
}

type RankedListProps = {
  title: string;
  empty: string;
  rows: [string, number][];
  /** With a total, each row reads "16 visitors (57%)" instead of just the count. */
  total?: number;
};

function RankedList({ title, empty, rows, total }: RankedListProps) {
  const { visitors: copy } = analytics;
  return (
    <section aria-label={title} className="rounded-card border border-border p-4">
      <h3 className="font-semibold">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-ink-muted">{empty}</p>
      ) : (
        <ol className="mt-2 flex flex-col gap-2">
          {rows.map(([name, visitors]) => (
            <li key={name} className="flex justify-between gap-4">
              <span className="break-all">{name}</span>
              <span className="shrink-0 text-right tabular-nums text-ink-muted">
                {total === undefined ? copy.visitorCount(visitors) : copy.share(visitors, total)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Everything Vercel's own Analytics page shows that its API can give us, in plain words. */
export function WebsiteVisitors({ data, notice, now, days }: WebsiteVisitorsProps) {
  const { visitors: copy } = analytics;
  let body = null;
  if (data) {
    const { totals } = data;
    const all = data.devices.reduce((sum, row) => sum + row.visitors, 0);
    const phones = data.devices
      .filter((row) => row.name?.toLowerCase() === "mobile")
      .reduce((sum, row) => sum + row.visitors, 0);
    const total = totals.now.visitors;
    body = (
      <>
        <div className="grid grid-cols-2 gap-4">
          <StatTile
            id="web-visitors"
            label={copy.visitors.title}
            value={String(totals.now.visitors)}
            sentence={copy.visitors.sentence(totals.now.visitors)}
            pill={copy.compare(
              totals.now.visitors,
              totals.before?.visitors ?? null,
              totals.before?.visitors ?? 0,
              days,
            )}
            help={copy.visitors.help}
          />
          <StatTile
            id="web-pageviews"
            label={copy.pageViews.title}
            value={String(totals.now.pageviews)}
            sentence={copy.pageViews.sentence(totals.now.pageviews)}
            pill={copy.compare(
              totals.now.pageviews,
              totals.before?.pageviews ?? null,
              totals.before?.visitors ?? 0,
              days,
            )}
            help={copy.pageViews.help}
          />
        </div>
        <DailyChart days={data.daily} now={now} chart={copy.chart} />
        <p className="text-sm text-ink-muted">{copy.testingNote}</p>
        <p className="text-sm text-ink-muted">{copy.dayEdges}</p>
        <div className="grid gap-4 md:grid-cols-2">
          <RankedList
            title={copy.pages.title}
            empty={copy.pages.empty}
            rows={top(data.pages, pageName, 8)}
          />
          <RankedList
            title={copy.referrers.title}
            empty={copy.referrers.empty}
            rows={top(data.referrers, referrerName, 7)}
          />
          <RankedList
            title={copy.countries.title}
            empty={copy.countries.empty}
            rows={top(data.countries, countryName, 7)}
            total={total}
          />
        </div>
        <section
          aria-label={copy.devices.title}
          className="flex flex-col gap-2 rounded-card border border-border p-4"
        >
          <h3 className="font-semibold">{copy.devices.title}</h3>
          {all === 0 ? (
            <p className="text-ink-muted">{copy.devices.empty}</p>
          ) : (
            <>
              <p>{copy.devices.sentence(Math.round((phones / all) * 10))}</p>
              <ProgressBar percent={(phones / all) * 100} label={copy.devices.barLabel} />
              <ul className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-ink-muted">
                {top(data.devices, deviceName, 5).map(([name, visitors]) => (
                  <li key={name}>
                    {name}: {copy.share(visitors, total)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        <div className="grid gap-4 md:grid-cols-2">
          <RankedList
            title={copy.browsers.title}
            empty={copy.browsers.empty}
            rows={top(data.browsers, (name) => name ?? "Unknown", 7)}
            total={total}
          />
          <RankedList
            title={copy.systems.title}
            empty={copy.systems.empty}
            rows={top(data.systems, (name) => name ?? "Unknown", 7)}
            total={total}
          />
        </div>
      </>
    );
  }
  return (
    <AnalyticsSection title={copy.section} notice={notice}>
      {body}
    </AnalyticsSection>
  );
}
