import { formatDateTime, relativeTime } from "@/frontend/lib/format";

/** Relative time ("in 2 hours", "yesterday") with the exact date and time underneath. */
export function WhenCell({ iso, now }: { iso: string; now: Date }) {
  return (
    <>
      <span className="block font-semibold">{relativeTime(iso, now)}</span>
      <span className="block text-sm text-ink-muted">{formatDateTime(iso, now)}</span>
    </>
  );
}
