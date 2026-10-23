import Link from "next/link";
import { Chips } from "@/frontend/components/ui/Chips";
import { SearchInput } from "@/frontend/components/ui/SearchInput";
import { Tabs } from "@/frontend/components/ui/Tabs";
import { bookingsPage } from "@/frontend/content/bookings";
import { common } from "@/frontend/content/common";
import { statusLabels } from "@/frontend/content/labels";
import { listHref } from "@/frontend/lib/links";
import { buttonClass } from "@/frontend/lib/ui";
import { BOOKING_STATUSES, type BookingStatus } from "@ayurshuddhi/shared/memberBookings";

type When = keyof typeof bookingsPage.when;

type BookingsToolbarProps = {
  when: When;
  status: BookingStatus | undefined;
  query: string;
  counts: Record<When, number>;
};

/**
 * Time-period tabs with counts, status chips (one at a time, "Any" by default) and a search box
 * that submits on Enter. Everything lives in the URL.
 */
export function BookingsToolbar({ when, status, query, counts }: BookingsToolbarProps) {
  const tabs = (Object.keys(bookingsPage.when) as When[]).map((key) => ({
    key,
    label: bookingsPage.when[key],
    count: counts[key],
    href: listHref("/bookings", { when: key, status, q: query }),
  }));
  const chips = [
    { key: "any", label: bookingsPage.anyStatus, href: listHref("/bookings", { when, q: query }) },
    ...BOOKING_STATUSES.map((value) => ({
      key: value,
      label: statusLabels[value].label,
      href: listHref("/bookings", { when, status: value, q: query }),
    })),
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <Tabs label={bookingsPage.whenLabel} items={tabs} activeKey={when} />
        {when === "today" ? (
          <Link
            href="/bookings/today/print"
            target="_blank"
            rel="noopener"
            className={buttonClass.secondary}
          >
            {bookingsPage.printSheet}
          </Link>
        ) : null}
      </div>
      <form
        action="/bookings"
        method="get"
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
      >
        <input type="hidden" name="when" value={when} />
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <SearchInput
          label={bookingsPage.searchLabel}
          placeholder={bookingsPage.searchPlaceholder}
          defaultValue={query}
          hint={common.searchHint}
        />
        {query ? (
          <Link href={listHref("/bookings", { when, status })} className={buttonClass.secondary}>
            {common.clearSearch}
          </Link>
        ) : null}
      </form>
      <Chips
        title={bookingsPage.statusLabel}
        label={bookingsPage.statusChipsLabel}
        items={chips}
        activeKey={status ?? "any"}
      />
    </div>
  );
}
