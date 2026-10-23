import type { Metadata } from "next";
import { requireAdmin } from "@/backend/auth/requireAdmin";
import { getTodaysVisits } from "@/backend/queries/overview";
import { DaySheet } from "@/frontend/components/sections/bookings/DaySheet";
import { daySheet } from "@/frontend/content/bookings";

export const metadata: Metadata = { title: daySheet.title };

/** Outside the (admin) group on purpose: the printed sheet has no header or tabs. */
export default async function DaySheetPage() {
  await requireAdmin();
  const visits = await getTodaysVisits();
  return <DaySheet now={new Date()} visits={visits} />;
}
