import type { Metadata } from "next";
import { Suspense } from "react";
import { z } from "zod";
import { requireAdmin } from "@/backend/auth/requireAdmin";
import { periodOf } from "@/backend/metrics/vercel";
import { getAccounts, getDatabaseSizeMb } from "@/backend/queries/analytics";
import { AccountsDatabase } from "@/frontend/components/sections/analytics/AccountsDatabase";
import { PageHeader } from "@/frontend/components/ui/PageHeader";
import { SectionSkeleton } from "@/frontend/components/ui/Skeleton";
import { Tabs } from "@/frontend/components/ui/Tabs";
import { analytics } from "@/frontend/content/analytics";
import { listHref } from "@/frontend/lib/links";
import {
  AllowanceSection,
  FunnelSection,
  VisitorsSection,
} from "@/app/(admin)/_sections/analyticsSections";

// A hang fails in 30 s, not in the platform's 300.
export const maxDuration = 30;

export const metadata: Metadata = { title: analytics.title };

const searchSchema = z.object({ days: z.enum(["7", "30"]).catch("7") });

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const days = Number(searchSchema.parse(await searchParams).days);
  const period = periodOf(days);
  const now = new Date();

  // Our own database: quick, so the shell (header, tabs, these cards) goes out with them. The
  // Vercel sections below stream in behind their own skeletons.
  const [accounts, size] = await Promise.all([getAccounts(days), getDatabaseSizeMb()]);

  return (
    <>
      <PageHeader title={analytics.title} intro={analytics.intro} />
      <Tabs
        label={analytics.periodLabel}
        activeKey={String(days)}
        items={(["7", "30"] as const).map((key) => ({
          key,
          label: analytics.periods[key],
          href: listHref("/analytics", { days: key }),
        }))}
      />
      <Suspense fallback={<SectionSkeleton title={analytics.visitors.section} blocks={2} />}>
        <VisitorsSection period={period} now={now} days={days} />
      </Suspense>
      <Suspense fallback={<SectionSkeleton title={analytics.funnel.section} blocks={1} />}>
        <FunnelSection period={period} />
      </Suspense>
      <AccountsDatabase
        accounts={accounts.ok ? accounts.data : null}
        databaseMb={size.ok ? size.data : null}
        days={days}
      />
      <Suspense fallback={<SectionSkeleton title={analytics.allowance.section} blocks={1} />}>
        <AllowanceSection period={period} />
      </Suspense>
      <p className="text-sm text-ink-muted">
        {analytics.footer}{" "}
        <a
          href="https://vercel.com/dashboard"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          {analytics.openVercel}
        </a>
      </p>
    </>
  );
}
