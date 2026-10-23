import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/backend/auth/requireAdmin";
import { getBooking } from "@/backend/queries/bookings";
import { BookingDetail } from "@/frontend/components/sections/bookings/BookingDetail";
import { PageHeader } from "@/frontend/components/ui/PageHeader";
import { bookingDetail } from "@/frontend/content/bookings";
import { common } from "@/frontend/content/common";

export const metadata: Metadata = { title: bookingDetail.titleFallback };

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const booking = await getBooking(id.data);
  if (!booking) notFound();

  return (
    <>
      <Link href="/bookings" className="inline-flex min-h-11 items-center underline">
        {bookingDetail.back}
      </Link>
      <PageHeader
        title={booking.patientName ?? common.unnamed}
        intro={`${bookingDetail.referenceLabel} ${booking.reference}`}
      />
      <BookingDetail booking={booking} now={new Date()} />
    </>
  );
}
