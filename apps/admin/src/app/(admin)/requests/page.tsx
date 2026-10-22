import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/backend/auth/requireAdmin";
import {
  countRequestsByGroup,
  listRequests,
  requestFiltersSchema,
} from "@/backend/queries/requests";
import { PAGE_SIZE } from "@/backend/queries/sql";
import { RequestsList } from "@/frontend/components/sections/requests/RequestsList";
import { RequestsToolbar } from "@/frontend/components/sections/requests/RequestsToolbar";
import { InfoPanel } from "@/frontend/components/ui/InfoPanel";
import { PageHeader } from "@/frontend/components/ui/PageHeader";
import { Pagination } from "@/frontend/components/ui/Pagination";
import { common } from "@/frontend/content/common";
import { requestsPage } from "@/frontend/content/requests";
import { listHref } from "@/frontend/lib/links";

export const metadata: Metadata = { title: requestsPage.title };

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const filters = requestFiltersSchema.parse(await searchParams);
  const [{ rows, total }, counts] = await Promise.all([
    listRequests(filters),
    countRequestsByGroup(filters.q),
  ]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (page: number) =>
    listHref("/requests", { group: filters.group, q: filters.q, page });
  // A page number past the end (an old link) goes to the last real page.
  if (filters.page > pages) redirect(href(pages));

  const from = (filters.page - 1) * PAGE_SIZE + 1;
  const empty = filters.q ? requestsPage.noMatch(filters.q) : requestsPage.empty[filters.group];

  return (
    <>
      <PageHeader title={requestsPage.title} intro={requestsPage.intro} />
      <RequestsToolbar group={filters.group} query={filters.q} counts={counts} />
      {total === 0 ? (
        <InfoPanel>
          <p>{empty}</p>
        </InfoPanel>
      ) : (
        <>
          <p className="text-ink-muted" aria-live="polite">
            {common.showing(from, from + rows.length - 1, total, requestsPage.nounPlural)}
          </p>
          <RequestsList rows={rows} now={new Date()} />
          <Pagination
            page={filters.page}
            pages={pages}
            previousHref={filters.page > 1 ? href(filters.page - 1) : null}
            nextHref={filters.page < pages ? href(filters.page + 1) : null}
          />
        </>
      )}
    </>
  );
}
