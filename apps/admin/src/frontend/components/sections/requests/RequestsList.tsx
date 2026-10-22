import Link from "next/link";
import { ContactButtons } from "@/frontend/components/ui/ContactButtons";
import { RequestStatusBadge } from "@/frontend/components/ui/StatusBadge";
import { WhenCell } from "@/frontend/components/ui/WhenCell";
import { timeWindows, type requestStatusLabels } from "@/frontend/content/labels";
import { requestsPage } from "@/frontend/content/requests";
import { formatDate, humanizeSlug } from "@/frontend/lib/format";

export type RequestRow = {
  id: string;
  reference: string;
  createdAt: string;
  status: keyof typeof requestStatusLabels;
  /** YYYY-MM-DD. */
  preferredDate: string;
  timeWindow: keyof typeof timeWindows;
  name: string;
  phone: string;
  email: string;
  serviceSlug: string;
  /** Null when the slug matches no service. */
  serviceName: string | null;
};

const { columns, cardLabels } = requestsPage;
const headCell = "px-4 py-2 text-sm font-semibold text-ink-muted";
const cell = "px-4 py-4 align-top";

function Patient({ row }: { row: RequestRow }) {
  return (
    <>
      <span className="block font-semibold">{row.name}</span>
      <span className="block font-mono">{row.phone}</span>
      <span className="block break-all text-ink-muted">{row.email}</span>
    </>
  );
}

function Preferred({ row, now }: { row: RequestRow; now: Date }) {
  return (
    <>
      <span className="block">{formatDate(row.preferredDate, now)}</span>
      <span className="block text-sm text-ink-muted">{timeWindows[row.timeWindow]}</span>
    </>
  );
}

const serviceOf = (row: RequestRow) => row.serviceName ?? humanizeSlug(row.serviceSlug);

/** Requests as a table on wide screens and as stacked cards below 640px. */
export function RequestsList({ rows, now }: { rows: RequestRow[]; now: Date }) {
  return (
    <>
      <ul className="flex flex-col gap-4 sm:hidden">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-col gap-4 rounded-card border border-border p-4">
            <div className="flex items-start justify-between gap-4">
              <Link href={`/requests/${row.id}`} className="hover:underline">
                <WhenCell iso={row.createdAt} now={now} />
              </Link>
              <RequestStatusBadge status={row.status} />
            </div>
            <div>
              <Patient row={row} />
            </div>
            <ContactButtons phone={row.phone} />
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-ink-muted">{cardLabels.service}</dt>
                <dd>{serviceOf(row)}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">{cardLabels.preferred}</dt>
                <dd>
                  <Preferred row={row} now={now} />
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">{cardLabels.reference}</dt>
                <dd className="font-mono">{row.reference}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-card border border-border sm:block">
        <table className="w-full text-left">
          <thead className="border-b border-border bg-surface">
            <tr>
              <th scope="col" className={headCell}>
                {columns.received}
              </th>
              <th scope="col" className={headCell}>
                {columns.patient}
              </th>
              <th scope="col" className={headCell}>
                {columns.service}
              </th>
              <th scope="col" className={headCell}>
                {columns.preferred}
              </th>
              <th scope="col" className={headCell}>
                {columns.status}
              </th>
              <th scope="col" className={headCell}>
                {columns.reference}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={cell}>
                  <Link href={`/requests/${row.id}`} className="hover:underline">
                    <WhenCell iso={row.createdAt} now={now} />
                  </Link>
                </td>
                <td className={cell}>
                  <Patient row={row} />
                  <ContactButtons phone={row.phone} className="mt-2" />
                </td>
                <td className={cell}>{serviceOf(row)}</td>
                <td className={cell}>
                  <Preferred row={row} now={now} />
                </td>
                <td className={cell}>
                  <RequestStatusBadge status={row.status} />
                </td>
                <td className={`${cell} font-mono`}>{row.reference}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
