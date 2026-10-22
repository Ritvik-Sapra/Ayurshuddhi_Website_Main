import { requestStatusLabels, type StatusTone } from "@/frontend/content/labels";
import { bookingStatusEntry } from "@/frontend/lib/status";
import type { BookingStatus } from "@ayurshuddhi/shared/memberBookings";

const dot: Record<StatusTone, string> = {
  attention: "bg-info-accent",
  upcoming: "bg-stat-ink",
  closed: "bg-ink-muted",
};

/** A small coloured dot and a plain label. The meaning is a tooltip; colour is never the only cue. */
function ToneBadge({ label, meaning, tone }: { label: string; meaning: string; tone: StatusTone }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap" title={meaning}>
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dot[tone]}`} />
      {label}
    </span>
  );
}

type StatusBadgeProps = {
  status: BookingStatus;
  /** With `now`: a confirmed visit that has ended shows "Awaiting update". */
  endsAt: string;
  now: Date;
};

export function StatusBadge({ status, endsAt, now }: StatusBadgeProps) {
  return <ToneBadge {...bookingStatusEntry(status, endsAt, now)} />;
}

export function RequestStatusBadge({ status }: { status: keyof typeof requestStatusLabels }) {
  return <ToneBadge {...requestStatusLabels[status]} />;
}
