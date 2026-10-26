import { settled } from "@/backend/metrics/result";
import { getVisitorTotals, periodOf } from "@/backend/metrics/vercel";
import {
  OverviewTiles,
  type OverviewTilesProps,
} from "@/frontend/components/sections/overview/OverviewTiles";

/** The Overview tiles once the website-visitor number has loaded; until then the page shows them with a placeholder for it. */
export async function OverviewTilesLoader(props: Omit<OverviewTilesProps, "visitors">) {
  const visitors = await settled(getVisitorTotals(periodOf(7)));
  return <OverviewTiles {...props} visitors={visitors.ok ? visitors.data : null} />;
}
