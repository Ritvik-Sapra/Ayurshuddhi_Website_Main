import type { Metadata } from "next";
import { requireAdmin } from "@/backend/auth/requireAdmin";
import { isMfaRequired } from "@/backend/env";
import { MfaOffBanner } from "@/frontend/components/layout/MfaOffBanner";
import { getTodaysVisits } from "@/backend/queries/overview";
import { DaySheet } from "@/frontend/components/sections/bookings/DaySheet";
import { daySheet } from "@/frontend/content/bookings";

// A hang fails in 30 s, not in the platform's 300.
export const maxDuration = 30;

export const metadata: Metadata = { title: daySheet.title };

/** Outside the (admin) group on purpose: the printed sheet has no header or tabs. */
export default async function DaySheetPage() {
  await requireAdmin();
  const visits = await getTodaysVisits();
  return (
    <>
      {isMfaRequired() ? null : <MfaOffBanner />}
      <DaySheet now={new Date()} visits={visits} />
    </>
  );
}
