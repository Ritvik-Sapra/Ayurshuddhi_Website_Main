import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/backend/auth/requireAdmin";
import {
  AttentionSection,
  ChartSection,
  TilesSection,
} from "@/app/(admin)/_sections/overviewSections";
import { PageHeader } from "@/frontend/components/ui/PageHeader";
import { SectionSkeleton } from "@/frontend/components/ui/Skeleton";
import { overview } from "@/frontend/content/overview";
import { dayPart, formatToday } from "@/frontend/lib/format";

export const maxDuration = 30;

export const metadata: Metadata = { title: overview.title };

export default async function OverviewPage() {
  const admin = await requireAdmin();
  const now = new Date();

  // Nothing here waits for the database or Vercel: the header goes out at once and each part
  // streams in behind its own skeleton (and fails alone, see overviewSections).
  return (
    <>
      <PageHeader
        title={`${overview.greeting[dayPart(now)]}, ${admin.firstName}`}
        intro={formatToday(now)}
      />
      <Suspense fallback={<SectionSkeleton title={overview.attention.title} blocks={2} />}>
        <AttentionSection now={now} />
      </Suspense>
      <Suspense fallback={<SectionSkeleton title={overview.tiles.label} blocks={4} />}>
        <TilesSection now={now} />
      </Suspense>
      <Suspense fallback={<SectionSkeleton title={overview.chart.title} blocks={1} />}>
        <ChartSection now={now} />
      </Suspense>
    </>
  );
}
