/** A thin green bar on a butter track: how much of an allowance is used. */
export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  const width = Math.min(100, Math.max(0, percent));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(width)}
      className="h-2 w-full overflow-hidden rounded-full bg-stat-bg"
    >
      <div className="h-full rounded-full bg-stat-ink" style={{ width: `${width}%` }} />
    </div>
  );
}
