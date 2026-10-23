import type { Metadata } from "next";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { getBookableServices, type BookableService } from "@/backend/services/bookableServices";
import { getCurrentMember } from "@/backend/services/profile";
import { BookingForm } from "@/frontend/components/forms/BookingForm";
import { AccountShell } from "@/frontend/components/layout/AccountShell";
import { GlassCard } from "@/frontend/components/ui/GlassCard";
import { getBookPage } from "@/frontend/content";
import { isIsoDate } from "@ayurshuddhi/shared/dates";
import { bookingDateRange } from "@ayurshuddhi/shared/schemas/bookingRequest";
import { normaliseIndianMobile } from "@ayurshuddhi/shared/schemas/phone";

export const metadata: Metadata = {
  title: "Book a Consultation",
  description:
    "Book a consultation at AyurshuddhiWellness in Greater Noida. Choose a date and time; booking is free online.",
  alternates: { canonical: "/book" },
  robots: { index: false, follow: true },
};

const first = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");

/**
 * /book: the booking form for guests and signed-in members. `?service=` and `?date=` preselect it
 * when valid; a signed-in member's name, phone and email are prefilled from their profile.
 */
export default async function BookPage({ searchParams }: PageProps<"/book">) {
  const params = await searchParams;
  const requestedService = first(params.service);
  const requestedDate = first(params.date);

  const [content, member, services] = await Promise.all([
    getBookPage(),
    getCurrentMember(),
    getBookableServices().catch((error: unknown) => {
      // Code only. The form says online booking is closed instead of failing the page.
      console.error("[book] services failed:", dbErrorCode(error) ?? "unknown");
      return [] as BookableService[];
    }),
  ]);

  const dateRange = bookingDateRange();
  const dateIsBookable =
    isIsoDate(requestedDate) && requestedDate >= dateRange.min && requestedDate <= dateRange.max;
  const preselected =
    services.find((service) => service.slug === requestedService)?.slug ??
    (services.length === 1 ? services[0].slug : "");

  return (
    <AccountShell className="items-center">
      <GlassCard
        as="section"
        aria-labelledby="book-title"
        className="flex w-full max-w-180 flex-col gap-6 px-6 py-10 text-cream lg:px-8"
      >
        <p className="text-body text-accent-soft lg:text-body-l">{content.eyebrow}</p>
        <h1 id="book-title" className="text-h4 lg:text-h2">
          {content.title}
        </h1>
        <p className="text-body">{content.intro}</p>
        <BookingForm
          content={content}
          signedIn={member !== null}
          dateRange={dateRange}
          services={services.map((service) => ({
            slug: service.slug,
            name: service.name,
            serviceId: service.serviceId,
            practitionerId: service.practitionerId,
            durationMinutes: service.durationMinutes,
          }))}
          defaults={{
            serviceSlug: preselected,
            date: dateIsBookable ? requestedDate : "",
            startsAt: "",
            name: member?.fullName ?? "",
            // The form shows +91 itself, so a saved Indian mobile prefills as its 10 digits.
            phone:
              (member?.phone && normaliseIndianMobile(member.phone)?.slice(3)) ||
              member?.phone ||
              "",
            email: member?.email ?? "",
            turnstileToken: "",
            notes: "",
            consent: false,
            website: "",
          }}
        />
      </GlassCard>
    </AccountShell>
  );
}
