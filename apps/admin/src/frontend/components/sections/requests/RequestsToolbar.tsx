import Link from "next/link";
import { SearchInput } from "@/frontend/components/ui/SearchInput";
import { Tabs } from "@/frontend/components/ui/Tabs";
import { common } from "@/frontend/content/common";
import { requestsPage } from "@/frontend/content/requests";
import { listHref } from "@/frontend/lib/links";
import { buttonClass } from "@/frontend/lib/ui";

type Group = keyof typeof requestsPage.groups;

type RequestsToolbarProps = {
  group: Group;
  query: string;
  counts: Record<Group, number>;
};

/** Group tabs with counts, then a search box that submits on Enter. Everything lives in the URL. */
export function RequestsToolbar({ group, query, counts }: RequestsToolbarProps) {
  const items = (Object.keys(requestsPage.groups) as Group[]).map((key) => ({
    key,
    label: requestsPage.groups[key],
    count: counts[key],
    href: listHref("/requests", { group: key, q: query }),
  }));

  return (
    <div className="flex flex-col gap-4">
      <Tabs label={requestsPage.groupLabel} items={items} activeKey={group} />
      <form
        action="/requests"
        method="get"
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
      >
        <input type="hidden" name="group" value={group} />
        <SearchInput
          label={requestsPage.searchLabel}
          placeholder={requestsPage.searchPlaceholder}
          defaultValue={query}
          hint={common.searchHint}
        />
        {query ? (
          <Link href={listHref("/requests", { group })} className={buttonClass.secondary}>
            {common.clearSearch}
          </Link>
        ) : null}
      </form>
    </div>
  );
}
