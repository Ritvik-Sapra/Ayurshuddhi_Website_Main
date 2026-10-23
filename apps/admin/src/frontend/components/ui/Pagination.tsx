import Link from "next/link";
import { common } from "@/frontend/content/common";
import { buttonClass } from "@/frontend/lib/ui";

type PaginationProps = {
  page: number;
  pages: number;
  /** null when there is no such page. */
  previousHref: string | null;
  nextHref: string | null;
};

export function Pagination({ page, pages, previousHref, nextHref }: PaginationProps) {
  if (pages <= 1) return null;
  return (
    <nav aria-label={common.paginationLabel} className="flex items-center justify-between gap-4">
      {previousHref ? (
        <Link href={previousHref} className={buttonClass.secondary}>
          {common.previous}
        </Link>
      ) : (
        <span aria-hidden="true" />
      )}
      <p className="text-ink-muted">{common.pageOf(page, pages)}</p>
      {nextHref ? (
        <Link href={nextHref} className={buttonClass.secondary}>
          {common.next}
        </Link>
      ) : (
        <span aria-hidden="true" />
      )}
    </nav>
  );
}
