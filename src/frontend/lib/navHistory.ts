/**
 * Counts in-app page views since the document loaded (see NavigationTracker). More than one means
 * the browser's previous history entry is a page of this site, so "Back" can safely go there.
 */
let pagesSeen = 0;

export function recordPageView() {
  pagesSeen += 1;
}

export function hasInAppHistory() {
  return pagesSeen > 1;
}
