import Link from "next/link";
import { ContactButtons } from "@/frontend/components/ui/ContactButtons";
import { StatusBadge } from "@/frontend/components/ui/StatusBadge";
import { WhenCell } from "@/frontend/components/ui/WhenCell";
import { bookingsPage } from "@/frontend/content/bookings";
import { common } from "@/frontend/content/common";
import { paymentModes } from "@/frontend/content/labels";
import type { BookingStatus } from "@ayurshuddhi/shared/memberBookings";

export type BookingRow = {
  id: string;
  reference: string;
  startsAt: string;
  endsAt: string;
  createdAt: string;
  status: BookingStatus;
  paymentMode: "pay_at_clinic" | "online";
  serviceName: string;
  patientName: string | null;
  patientPhone: string | null;
  patientEmail: string | null;
};

const { columns, cardLabels } = bookingsPage;
const headCell = "px-4 py-2 text-sm font-semibold text-ink-muted";
const cell = "px-4 py-4 align-top";

function Patient({ row }: { row: BookingRow }) {
  return (
    <>
      <span className="block font-semibold">{row.patientName ?? common.unnamed}</span>
      {row.patientPhone ? <span className="block font-mono">{row.patientPhone}</span> : null}
      {row.patientEmail ? (
        <span className="block break-all text-ink-muted">{row.patientEmail}</span>
      ) : null}
    </>
  );
}

/** Bookings as a table on wide screens and as stacked cards below 640px. */
export function BookingsList({ rows, now }: { rows: BookingRow[]; now: Date }) {
  return (
    <>
      <ul className="flex flex-col gap-4 sm:hidden">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-col gap-4 rounded-card border border-border p-4">
            <div className="flex items-start justify-between gap-4">
              <Link href={`/bookings/${row.id}`} className="hover:underline">
                <WhenCell iso={row.startsAt} now={now} />
              </Link>
              <StatusBadge status={row.status} endsAt={row.endsAt} now={now} />
            </div>
            <div>
              <Patient row={row} />
            </div>
            {row.patientPhone ? <ContactButtons phone={row.patientPhone} /> : null}
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-ink-muted">{cardLabels.service}</dt>
                <dd>{row.serviceName}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">{cardLabels.payment}</dt>
                <dd>{paymentModes[row.paymentMode].label}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">{cardLabels.received}</dt>
                <dd>
                  <WhenCell iso={row.createdAt} now={now} />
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
                {columns.visit}
              </th>
              <th scope="col" className={headCell}>
                {columns.patient}
              </th>
              <th scope="col" className={headCell}>
                {columns.service}
              </th>
              <th scope="col" className={headCell}>
                {columns.status}
              </th>
              <th scope="col" className={headCell}>
                {columns.payment}
              </th>
              <th scope="col" className={headCell}>
                {columns.received}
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
                  <Link href={`/bookings/${row.id}`} className="hover:underline">
                    <WhenCell iso={row.startsAt} now={now} />
                  </Link>
                </td>
                <td className={cell}>
                  <Patient row={row} />
                  {row.patientPhone ? (
                    <ContactButtons phone={row.patientPhone} className="mt-2" />
                  ) : null}
                </td>
                <td className={cell}>{row.serviceName}</td>
                <td className={cell}>
                  <StatusBadge status={row.status} endsAt={row.endsAt} now={now} />
                </td>
                <td className={cell}>{paymentModes[row.paymentMode].label}</td>
                <td className={cell}>
                  <WhenCell iso={row.createdAt} now={now} />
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
