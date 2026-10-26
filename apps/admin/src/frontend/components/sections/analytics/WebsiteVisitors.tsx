import { DailyChart } from "@/frontend/components/sections/overview/DailyChart";
import { InfoPanel } from "@/frontend/components/ui/InfoPanel";
import { ProgressBar } from "@/frontend/components/ui/ProgressBar";
import { StatTile } from "@/frontend/components/ui/StatTile";
import { analytics, deviceName, pageName, referrerName } from "@/frontend/content/analytics";

type Row = { name: string | null; visitors: number };

/** One part of the section: its data, or the notice that explains why it is missing. */
export type Block<T> = { data: T; notice: null } | { data: null; notice: string };

export type Totals = {
  now: { visitors: number; pageviews: number };
  before: { visitors: number; pageviews: number } | null;
};

type WebsiteVisitorsProps = {
  /** Each part loads (and fails) on its own, so one failed call hides only its own part. */
  totals: Block<Totals>;
  daily: Block<{ day: string; total: number }[]>;
  pages: Block<Row[]>;
  referrers: Block<Row[]>;
  devices: Block<Row[]>;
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

function Notice({ text }: { text: string }) {
  return (
    <InfoPanel>
      <p>{text}</p>
    </InfoPanel>
  );
}

/** Visitors, page views, the daily chart and the top lists: what Vercel's API gives us, in plain words. */
export function WebsiteVisitors({
  totals,
  daily,
  pages,
  referrers,
  devices,
  now,
  days,
}: WebsiteVisitorsProps) {
  const { visitors: copy } = analytics;
  const total = totals.data?.now.visitors ?? 0;
  const all = devices.data?.reduce((sum, row) => sum + row.visitors, 0) ?? 0;
  const phones = (devices.data ?? [])
    .filter((row) => row.name?.toLowerCase() === "mobile")
    .reduce((sum, row) => sum + row.visitors, 0);

  return (
    <section aria-label={copy.section} className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">{copy.section}</h2>
      {totals.data ? (
        <div className="grid grid-cols-2 gap-4">
          <StatTile
            id="web-visitors"
            label={copy.visitors.title}
            value={String(totals.data.now.visitors)}
            sentence={copy.visitors.sentence(totals.data.now.visitors)}
            pill={copy.compare(
              totals.data.now.visitors,
              totals.data.before?.visitors ?? null,
              totals.data.before?.visitors ?? 0,
              days,
            )}
            help={copy.visitors.help}
          />
          <StatTile
            id="web-pageviews"
            label={copy.pageViews.title}
            value={String(totals.data.now.pageviews)}
            sentence={copy.pageViews.sentence(totals.data.now.pageviews)}
            pill={copy.compare(
              totals.data.now.pageviews,
              totals.data.before?.pageviews ?? null,
              totals.data.before?.visitors ?? 0,
              days,
            )}
            help={copy.pageViews.help}
          />
        </div>
      ) : (
        <Notice text={totals.notice} />
      )}
      {daily.data ? (
        <DailyChart days={daily.data} now={now} chart={copy.chart} />
      ) : (
        <Notice text={daily.notice} />
      )}
      <p className="text-sm text-ink-muted">{copy.testingNote}</p>
      <p className="text-sm text-ink-muted">{copy.dayEdges}</p>
      <div className="grid gap-4 md:grid-cols-2">
        {pages.data ? (
          <RankedList
            title={copy.pages.title}
            empty={copy.pages.empty}
            rows={top(pages.data, pageName, 8)}
          />
        ) : (
          <Notice text={pages.notice} />
        )}
        {referrers.data ? (
          <RankedList
            title={copy.referrers.title}
            empty={copy.referrers.empty}
            rows={top(referrers.data, referrerName, 7)}
          />
        ) : (
          <Notice text={referrers.notice} />
        )}
      </div>
      {devices.data ? (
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
                {top(devices.data, deviceName, 5).map(([name, visitors]) => (
                  <li key={name}>
                    {name}: {copy.share(visitors, total)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      ) : (
        <Notice text={devices.notice} />
      )}
    </section>
  );
}
