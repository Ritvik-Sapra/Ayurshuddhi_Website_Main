"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { recordPageView } from "@/frontend/lib/navHistory";

/** Records every client-side page change so BackButton knows whether history stays on this site. */
export function NavigationTracker() {
  const pathname = usePathname();
  useEffect(() => {
    recordPageView();
  }, [pathname]);
  return null;
}
