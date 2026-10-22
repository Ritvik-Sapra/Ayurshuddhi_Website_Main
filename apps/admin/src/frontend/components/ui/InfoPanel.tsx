import type { ReactNode } from "react";

type InfoPanelProps = {
  children: ReactNode;
  title?: string;
  /** Wider padding for a page-level notice; the default suits a tip inside a card. */
  className?: string;
};

/**
 * Vanilla notice with a 3px burnt-orange left border: tips, "needs attention", empty states and
 * explanations. Text is always --info-ink; orange is only the border.
 */
export function InfoPanel({ children, title, className = "" }: InfoPanelProps) {
  return (
    <div
      className={`rounded-card border-l-3 border-info-accent bg-info-bg p-4 text-info-ink ${className}`}
    >
      {title ? <h2 className="mb-2 text-base font-semibold">{title}</h2> : null}
      {children}
    </div>
  );
}
