import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/backend/auth/requireAdmin";
import {
  bookingFiltersSchema,
  countBookingsByWhen,
  listBookings,
} from "@/backend/queries/bookings";
import { PAGE_SIZE } from "@/backend/queries/sql";
import { BookingsList } from "@/frontend/components/sections/bookings/BookingsList";
import { BookingsToolbar } from "@/frontend/components/sections/bookings/BookingsToolbar";
import { InfoPanel } from "@/frontend/components/ui/InfoPanel";
import { PageHeader } from "@/frontend/components/ui/PageHeader";
import { Pagination } from "@/frontend/components/ui/Pagination";
import { bookingsPage } from "@/frontend/content/bookings";
import { common } from "@/frontend/content/common";
import { listHref } from "@/frontend/lib/links";

// A hang fails in 30 s, not in the platform's 300.
export const maxDuration = 30;

export const metadata: Metadata = { title: bookingsPage.title };

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const filters = bookingFiltersSchema.parse(await searchParams);
  const [rows, counts] = await Promise.all([listBookings(filters), countBookingsByWhen(filters)]);

  const total = counts[filters.when];
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (page: number) =>
    listHref("/bookings", { when: filters.when, status: filters.status, q: filters.q, page });
  // A page number past the end (an old link) goes to the last real page.
  if (filters.page > pages) redirect(href(pages));

  const from = (filters.page - 1) * PAGE_SIZE + 1;
  const empty = filters.q
    ? bookingsPage.noMatch(filters.q)
    : filters.status
      ? bookingsPage.noMatchFilters
      : bookingsPage.empty[filters.when];

  return (
    <>
      <PageHeader title={bookingsPage.title} intro={bookingsPage.intro} />
      <BookingsToolbar
        when={filters.when}
        status={filters.status}
        query={filters.q}
        counts={counts}
      />
      {total === 0 ? (
        <InfoPanel>
          <p>{empty}</p>
        </InfoPanel>
      ) : (
        <>
          <p className="text-ink-muted" aria-live="polite">
            {common.showing(from, from + rows.length - 1, total, bookingsPage.nounPlural)}
          </p>
          <BookingsList rows={rows} now={new Date()} />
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
