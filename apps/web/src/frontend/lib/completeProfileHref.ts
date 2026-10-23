/** Where a signed-in member with a missing name, phone or consent finishes their profile. */
export function completeProfileHref(next: string) {
  return `/signup?complete=1&next=${encodeURIComponent(next)}`;
}
