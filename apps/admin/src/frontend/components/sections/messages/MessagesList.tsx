import Link from "next/link";
import { ContactButtons } from "@/frontend/components/ui/ContactButtons";
import { WhenCell } from "@/frontend/components/ui/WhenCell";
import { messagesPage } from "@/frontend/content/messages";

export type MessageRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  preview: string;
  createdAt: string;
};

const { columns } = messagesPage;
const headCell = "px-4 py-2 text-sm font-semibold text-ink-muted";
const cell = "px-4 py-4 align-top";

function Sender({ row }: { row: MessageRow }) {
  return (
    <>
      <span className="block font-semibold">{row.name}</span>
      <span className="block break-all text-ink-muted">{row.email}</span>
      {row.phone ? <span className="block font-mono">{row.phone}</span> : null}
    </>
  );
}

/** Messages as a table on wide screens and as stacked cards below 640px. */
export function MessagesList({ rows, now }: { rows: MessageRow[]; now: Date }) {
  return (
    <>
      <ul className="flex flex-col gap-4 sm:hidden">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-col gap-4 rounded-card border border-border p-4">
            <Link href={`/messages/${row.id}`} className="hover:underline">
              <span className="block font-semibold">{row.subject ?? messagesPage.noSubject}</span>
              <span className="line-clamp-2 text-ink-muted">{row.preview}</span>
            </Link>
            <div>
              <Sender row={row} />
            </div>
            {row.phone ? <ContactButtons phone={row.phone} /> : null}
            <div className="text-sm">
              <WhenCell iso={row.createdAt} now={now} />
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-card border border-border sm:block">
        <table className="w-full text-left">
          <thead className="border-b border-border bg-surface">
            <tr>
              <th scope="col" className={headCell}>
                {columns.from}
              </th>
              <th scope="col" className={headCell}>
                {columns.subject}
              </th>
              <th scope="col" className={headCell}>
                {columns.message}
              </th>
              <th scope="col" className={headCell}>
                {columns.received}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={cell}>
                  <Sender row={row} />
                </td>
                <td className={cell}>
                  <Link href={`/messages/${row.id}`} className="font-semibold hover:underline">
                    {row.subject ?? messagesPage.noSubject}
                  </Link>
                </td>
                <td className={`${cell} max-w-xs`}>
                  <span className="line-clamp-1 text-ink-muted">{row.preview}</span>
                </td>
                <td className={cell}>
                  <WhenCell iso={row.createdAt} now={now} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
