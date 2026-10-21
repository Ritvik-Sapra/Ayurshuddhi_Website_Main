import { AdminBookingActions } from "@/frontend/components/forms/AdminBookingActions";
import type { AdminPageContent } from "@/frontend/content/admin";
import type { BookingStatus } from "@ayurshuddhi/shared/memberBookings";
import type { AdminActionResult } from "@ayurshuddhi/shared/schemas/adminBooking";

/** One booking, display-ready (times already in IST). */
export type AdminBookingView = {
  id: string;
  reference: string;
  time: string;
  serviceName: string;
  patientName: string;
  patientPhone: string | null;
  patientEmail: string | null;
  notes: string | null;
  status: BookingStatus;
};

type AdminBookingsProps = {
  /** Days in order, each with its bookings by start time. */
  days: readonly { label: string; bookings: readonly AdminBookingView[] }[];
  copy: AdminPageContent;
  action: (previous: AdminActionResult | null, formData: FormData) => Promise<AdminActionResult>;
};

const cellClass = "px-3 py-3 align-top";

/** The admin bookings list: a table per clinic day. Scrolls sideways on narrow screens. */
export function AdminBookings({ days, copy, action }: AdminBookingsProps) {
  if (days.length === 0) return <p className="text-body">{copy.empty}</p>;
  const { columns } = copy;

  return (
    <div className="flex flex-col gap-10">
      {days.map((day) => (
        <section key={day.label} className="flex flex-col gap-3">
          <h2 className="text-h6">{day.label}</h2>
          <div className="overflow-x-auto rounded-card border border-card-border">
            <table className="w-full min-w-240 text-left text-small text-cream">
              <thead className="bg-glass-strong">
                <tr>
                  {[
                    columns.time,
                    columns.service,
                    columns.name,
                    columns.phone,
                    columns.email,
                    columns.notes,
                    columns.status,
                    columns.reference,
                    columns.actions,
                  ].map((heading) => (
                    <th key={heading} scope="col" className={`${cellClass} font-semibold`}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {day.bookings.map((booking) => (
                  <tr key={booking.id} className="border-t border-card-border">
                    <td className={`${cellClass} whitespace-nowrap`}>{booking.time}</td>
                    <td className={cellClass}>{booking.serviceName}</td>
                    <td className={cellClass}>{booking.patientName}</td>
                    <td className={`${cellClass} whitespace-nowrap`}>
                      {booking.patientPhone ? (
                        <a href={`tel:${booking.patientPhone}`} className="link-underline">
                          {booking.patientPhone}
                        </a>
                      ) : null}
                    </td>
                    <td className={`${cellClass} wrap-break-word`}>{booking.patientEmail}</td>
                    <td className={`${cellClass} max-w-64 whitespace-pre-wrap wrap-break-word`}>
                      {booking.notes}
                    </td>
                    <td className={cellClass}>{copy.statusLabels[booking.status]}</td>
                    <td className={`${cellClass} font-semibold tracking-wide`}>
                      {booking.reference}
                    </td>
                    <td className={cellClass}>
                      {booking.status === "confirmed" ? (
                        <AdminBookingActions
                          bookingId={booking.id}
                          reference={booking.reference}
                          copy={copy.actions}
                          action={action}
                        />
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
