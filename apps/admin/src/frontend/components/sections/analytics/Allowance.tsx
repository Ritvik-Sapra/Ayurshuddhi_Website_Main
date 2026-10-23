import { AnalyticsSection } from "@/frontend/components/sections/analytics/AnalyticsSection";
import { InfoPanel } from "@/frontend/components/ui/InfoPanel";
import { ProgressBar } from "@/frontend/components/ui/ProgressBar";
import { StatTile } from "@/frontend/components/ui/StatTile";
import { HOBBY_EVENT_LIMIT, WARN_PERCENT, analytics } from "@/frontend/content/analytics";

type AllowanceProps = {
  /** Page views since the 1st of this month; null when they could not be loaded. */
  used: number | null;
  notice: string | null;
};

/** Page views used this month against the free Vercel plan's allowance. */
export function Allowance({ used, notice }: AllowanceProps) {
  const { allowance: copy } = analytics;
  const percent = used === null ? 0 : Math.round((used / HOBBY_EVENT_LIMIT) * 100);
  return (
    <AnalyticsSection title={copy.section} notice={notice}>
      {used !== null ? (
        <>
          <StatTile
            id="analytics-allowance"
            label={copy.title}
            value={String(used)}
            sentence={copy.sentence(used)}
            help={copy.help}
          >
            <ProgressBar percent={percent} label={copy.barLabel} />
          </StatTile>
          {percent >= WARN_PERCENT ? (
            <InfoPanel>
              <p>{copy.warning}</p>
            </InfoPanel>
          ) : null}
        </>
      ) : null}
    </AnalyticsSection>
  );
}
