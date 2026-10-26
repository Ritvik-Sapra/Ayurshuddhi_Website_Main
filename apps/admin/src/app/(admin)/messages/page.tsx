import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/backend/auth/requireAdmin";
import { listMessages, messageFiltersSchema } from "@/backend/queries/messages";
import { PAGE_SIZE } from "@/backend/queries/sql";
import { MessagesList } from "@/frontend/components/sections/messages/MessagesList";
import { InfoPanel } from "@/frontend/components/ui/InfoPanel";
import { PageHeader } from "@/frontend/components/ui/PageHeader";
import { Pagination } from "@/frontend/components/ui/Pagination";
import { SearchInput } from "@/frontend/components/ui/SearchInput";
import { common } from "@/frontend/content/common";
import { messagesPage } from "@/frontend/content/messages";
import { listHref } from "@/frontend/lib/links";
import { buttonClass } from "@/frontend/lib/ui";
import Link from "next/link";

// A hang fails in 30 s, not in the platform's 300.
export const maxDuration = 30;

export const metadata: Metadata = { title: messagesPage.title };

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const filters = messageFiltersSchema.parse(await searchParams);
  const { rows, total } = await listMessages(filters);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (page: number) => listHref("/messages", { q: filters.q, page });
  // A page number past the end (an old link) goes to the last real page.
  if (filters.page > pages) redirect(href(pages));

  const from = (filters.page - 1) * PAGE_SIZE + 1;

  return (
    <>
      <PageHeader title={messagesPage.title} intro={messagesPage.intro} />
      <form
        action="/messages"
        method="get"
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
      >
        <SearchInput
          label={messagesPage.searchLabel}
          placeholder={messagesPage.searchPlaceholder}
          defaultValue={filters.q}
          hint={common.searchHint}
        />
        {filters.q ? (
          <Link href="/messages" className={buttonClass.secondary}>
            {common.clearSearch}
          </Link>
        ) : null}
      </form>
      {total === 0 ? (
        <InfoPanel>
          <p>{filters.q ? messagesPage.noMatch(filters.q) : messagesPage.empty}</p>
        </InfoPanel>
      ) : (
        <>
          <p className="text-ink-muted" aria-live="polite">
            {common.showing(from, from + rows.length - 1, total, messagesPage.nounPlural)}
          </p>
          <MessagesList rows={rows} now={new Date()} />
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
