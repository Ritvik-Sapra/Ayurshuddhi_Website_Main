import { InfoPanel } from "@/frontend/components/ui/InfoPanel";
import { PrintButton } from "@/frontend/components/ui/PrintButton";
import { common } from "@/frontend/content/common";
import { daySheet } from "@/frontend/content/bookings";
import { formatTime, formatToday } from "@/frontend/lib/format";
import Link from "next/link";
import { buttonClass } from "@/frontend/lib/ui";

type DaySheetProps = {
  now: Date;
  visits: {
    id: string;
    startsAt: string;
    patientName: string | null;
    patientPhone: string | null;
    serviceName: string;
  }[];
};

/** Reception's printable list for today: time, name, phone, service. No navigation. */
export function DaySheet({ now, visits }: DaySheetProps) {
  const { columns } = daySheet;
  return (
    <main className="mx-auto flex w-full max-w-page flex-col gap-6 p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-title font-semibold">{daySheet.heading(formatToday(now))}</h1>
          <p className="text-ink-muted">
            {daySheet.summary(visits.length)} · {daySheet.printedAt(formatTime(now.toISOString()))}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <Link href="/bookings?when=today" className={buttonClass.secondary}>
            {daySheet.back}
          </Link>
          <PrintButton label={daySheet.print} />
        </div>
      </header>
      {visits.length === 0 ? (
        <InfoPanel className="print:border print:border-border">
          <p>{daySheet.empty}</p>
        </InfoPanel>
      ) : (
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-ink">
              <th scope="col" className="py-2 pr-4">
                {columns.time}
              </th>
              <th scope="col" className="py-2 pr-4">
                {columns.name}
              </th>
              <th scope="col" className="py-2 pr-4">
                {columns.phone}
              </th>
              <th scope="col" className="py-2">
                {columns.service}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visits.map((visit) => (
              <tr key={visit.id}>
                <td className="py-2 pr-4 font-mono">{formatTime(visit.startsAt)}</td>
                <td className="py-2 pr-4 font-semibold">{visit.patientName ?? common.unnamed}</td>
                <td className="py-2 pr-4 font-mono">{visit.patientPhone ?? ""}</td>
                <td className="py-2">{visit.serviceName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
