import type { ReactNode } from "react";
import { TileHeader } from "@/frontend/components/ui/TileHeader";
import { overview } from "@/frontend/content/overview";

type StatTileProps = {
  id: string;
  label: string;
  value: string;
  /** The one-line sentence that explains the number in plain words. */
  sentence: string;
  /** What the number means, shown when staff open the ⓘ button. */
  help: string;
  /** A comparison in words ("4 more than last week"), shown as a small butter pill. */
  pill?: string | null;
  /** Fills the whole row on phones (an odd last tile would leave a gap). */
  wide?: boolean;
  /** Extra content under the sentence, e.g. a progress bar. */
  children?: ReactNode;
};

/** One compact number: white tile, green number, butter pill only for a comparison. */
export function StatTile({
  id,
  label,
  value,
  sentence,
  help,
  pill,
  wide,
  children,
}: StatTileProps) {
  return (
    <section
      aria-label={label}
      className={`@container relative flex flex-col gap-1 rounded-card border border-border bg-canvas p-4 ${
        wide ? "col-span-2 sm:col-span-1" : ""
      }`}
    >
      <TileHeader
        id={id}
        label={label}
        help={help}
        buttonLabel={overview.tiles.helpButton(label)}
      />
      <p className="stat-number font-semibold tabular-nums text-stat-ink">{value}</p>
      <p className="text-sm">{sentence}</p>
      {pill ? (
        <p>
          <span className="inline-block rounded-full bg-stat-bg px-3 text-xs font-semibold text-stat-ink">
            {pill}
          </span>
        </p>
      ) : null}
      {children}
    </section>
  );
}
