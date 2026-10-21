import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { updateBookingStatusAction } from "@/backend/actions/admin";
import { getAdmin, getAdminBookings } from "@/backend/services/admin";
import {
  AdminBookings,
  type AdminBookingView,
} from "@/frontend/components/sections/admin/AdminBookings";
import { controlClass } from "@/frontend/components/ui/FormField";
import { adminPage as copy } from "@/frontend/content/admin";
import {
  addDays,
  clinicDateOf,
  clinicToday,
  formatClinicDay,
  formatClinicTime,
  isIsoDate,
} from "@ayurshuddhi/shared/dates";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

/** Days shown after today when no single day is picked. */
const RANGE_DAYS = 14;

/**
 * /admin: the clinic's bookings, server-rendered for admins only (profiles.role = 'admin', checked
 * with the verified user). Anyone else gets the 404 page, so the route doesn't reveal itself.
 */
export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const admin = await getAdmin();
  if (!admin) notFound();

  const requested = (await searchParams).date;
  const day = typeof requested === "string" && isIsoDate(requested) ? requested : null;
  const from = day ?? clinicToday();
  const to = day ?? addDays(from, RANGE_DAYS);
  const rows = await getAdminBookings(admin, from, to);

  const days = new Map<string, AdminBookingView[]>();
  for (const row of rows) {
    const key = clinicDateOf(row.startsAt);
    const list = days.get(key) ?? [];
    list.push({
      id: row.id,
      reference: row.reference,
      time: formatClinicTime(row.startsAt),
      serviceName: row.serviceName,
      patientName: row.patientName ?? "",
      patientPhone: row.patientPhone,
      patientEmail: row.patientEmail,
      notes: row.notes,
      status: row.status,
    });
    days.set(key, list);
  }

  return (
    <section className="min-h-svh bg-green-dark px-5 pb-20 pt-(--nav-height) text-cream lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 pt-10">
        <header className="flex flex-col gap-2">
          <h1 className="text-h4 lg:text-h3">{copy.title}</h1>
          <p className="text-body">
            {day ? `${formatClinicDay(day)}. ${copy.dayIntro}` : copy.rangeIntro}
          </p>
        </header>
        <form method="get" className="flex flex-wrap items-end gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="admin-date" className="text-small">
              {copy.picker.label}
            </label>
            <input
              id="admin-date"
              name="date"
              type="date"
              defaultValue={day ?? ""}
              required
              className={controlClass}
            />
          </div>
          <button
            type="submit"
            className="min-h-11 rounded-sm bg-green px-4 text-small text-cream hover:bg-green-dark"
          >
            {copy.picker.submit}
          </button>
          {day ? (
            <Link href="/admin" className="link-underline flex min-h-11 items-center text-small">
              {copy.picker.reset}
            </Link>
          ) : null}
        </form>
        <AdminBookings
          days={Array.from(days, ([key, bookings]) => ({ label: formatClinicDay(key), bookings }))}
          copy={copy}
          action={updateBookingStatusAction}
        />
      </div>
    </section>
  );
}
