import { AnalyticsSection } from "@/frontend/components/sections/analytics/AnalyticsSection";
import { InfoPanel } from "@/frontend/components/ui/InfoPanel";
import { ProgressBar } from "@/frontend/components/ui/ProgressBar";
import { StatTile } from "@/frontend/components/ui/StatTile";
import { FREE_DB_LIMIT_MB, WARN_PERCENT, analytics } from "@/frontend/content/analytics";

type AccountsDatabaseProps = {
  /** Each is null when its number could not be loaded. */
  accounts: { total: number; recent: number } | null;
  databaseMb: number | null;
  days: number;
};

/** Registered accounts and database size against the free plan's limit. */
export function AccountsDatabase({ accounts, databaseMb, days }: AccountsDatabaseProps) {
  const { accounts: copy } = analytics;
  const percent = databaseMb === null ? 0 : Math.round((databaseMb / FREE_DB_LIMIT_MB) * 100);
  return (
    <AnalyticsSection
      title={copy.section}
      notice={accounts || databaseMb !== null ? null : analytics.unavailable}
    >
      <div className="grid grid-cols-2 gap-4">
        {accounts ? (
          <StatTile
            id="accounts"
            label={copy.accounts.title}
            value={String(accounts.total)}
            sentence={copy.accounts.sentence(accounts.recent, days)}
            help={copy.accounts.help}
          />
        ) : null}
        {databaseMb !== null ? (
          <StatTile
            id="database-size"
            label={copy.database.title}
            value={copy.database.value(databaseMb)}
            sentence={copy.database.sentence(databaseMb, percent)}
            help={copy.database.help}
          >
            <ProgressBar percent={percent} label={copy.database.barLabel} />
          </StatTile>
        ) : null}
      </div>
      {databaseMb !== null && percent >= WARN_PERCENT ? (
        <InfoPanel>
          <p>{copy.database.warning}</p>
        </InfoPanel>
      ) : null}
    </AnalyticsSection>
  );
}
