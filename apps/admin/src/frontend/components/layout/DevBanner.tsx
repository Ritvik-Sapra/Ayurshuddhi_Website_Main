import { site } from "@/frontend/content/site";

/**
 * Pinned to the top of every page while the developer bypass is active. A vanilla notice with a
 * burnt-orange border, so nobody mistakes a local preview for the real, protected panel.
 */
export function DevBanner() {
  return (
    <div
      role="status"
      className="dev-banner sticky top-0 z-50 border-b-3 border-info-accent bg-info-bg px-4 py-2 text-center text-sm font-semibold text-info-ink print:hidden"
    >
      {site.devBanner}
    </div>
  );
}
