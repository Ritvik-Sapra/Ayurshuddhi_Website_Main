import { AnalyticsSection } from "@/frontend/components/sections/analytics/AnalyticsSection";
import { analytics, formatNumber } from "@/frontend/content/analytics";

type FunnelProps = {
  /** null: the numbers could not be loaded, `notice` says why. */
  data: { visitors: number; bookings: number } | null;
  notice: string | null;
};

/**
 * How many of the people who opened the booking page booked. Hidden when nobody opened it; with
 * fewer than `funnel.minVisitors` people a rate would mean nothing, so the counts are shown instead.
 */
export function Funnel({ data, notice }: FunnelProps) {
  if (data && data.visitors === 0) return null;
  const { funnel } = analytics;
  const per100 = data ? Math.min(100, (data.bookings / data.visitors) * 100) : 0;
  const tooFew = data !== null && data.visitors < funnel.minVisitors;
  return (
    <AnalyticsSection title={funnel.section} notice={notice}>
      {data ? (
        <div className="flex flex-col gap-2 rounded-card bg-stat-bg p-4 text-stat-ink sm:p-6">
          {tooFew ? (
            <p className="text-title font-semibold">
              {funnel.tooFew(data.visitors, data.bookings)}
            </p>
          ) : (
            <>
              <p className="text-title font-semibold">{funnel.sentence(formatNumber(per100))}</p>
              <p>{funnel.detail(data.visitors, data.bookings)}</p>
            </>
          )}
          <p className="text-sm">{funnel.footnote}</p>
        </div>
      ) : null}
    </AnalyticsSection>
  );
}
