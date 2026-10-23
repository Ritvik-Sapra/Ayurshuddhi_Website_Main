import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { dbErrorCode } from "@ayurshuddhi/db/errors";
import { getBookableServices, type BookableService } from "@/backend/services/bookableServices";
import { getCurrentMember, isUsable } from "@/backend/services/profile";
import { BookingForm } from "@/frontend/components/forms/BookingForm";
import { MemberGateNotice } from "@/frontend/components/forms/MemberGateNotice";
import { AccountShell } from "@/frontend/components/layout/AccountShell";
import { GlassCard } from "@/frontend/components/ui/GlassCard";
import { getBookPage } from "@/frontend/content";
import { memberGate } from "@/frontend/content/memberGate";
import { completeProfileHref } from "@/frontend/lib/completeProfileHref";
import { isIsoDate } from "@ayurshuddhi/shared/dates";
import { bookingDateRange } from "@ayurshuddhi/shared/schemas/bookingRequest";

export const metadata: Metadata = {
  title: "Book a Consultation",
  description:
    "Book a consultation at AyurshuddhiWellness in Greater Noida. Choose a date and time; booking is free online.",
  alternates: { canonical: "/book" },
  robots: { index: false, follow: true },
};

const first = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");

/**
 * /book: members only. `?service=` and `?date=` preselect the form when valid. Logged out: the
 * member gate (log in / create account) takes the form's place. Signed in without a name, phone or
 * current consent: sent to finish the profile. Either way the member returns to /book with the
 * query string it was opened with. A member's details go to the form read-only.
 */
export default async function BookPage({ searchParams }: PageProps<"/book">) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of typeof value === "string" ? [value] : (value ?? [])) query.append(key, item);
  }
  const here = query.size ? `/book?${query}` : "/book";
  const requestedService = first(params.service);
  const requestedDate = first(params.date);

  const [content, currentMember, services] = await Promise.all([
    getBookPage(),
    getCurrentMember(),
    getBookableServices().catch((error: unknown) => {
      // Code only. The form says online booking is closed instead of failing the page.
      console.error("[book] services failed:", dbErrorCode(error) ?? "unknown");
      return [] as BookableService[];
    }),
  ]);

  // An unconfirmed email is "not signed in", the same as POST /api/book treats it.
  const member = currentMember?.emailConfirmed ? currentMember : null;
  if (member && !isUsable(member)) redirect(completeProfileHref(here));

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
        {member ? (
          <BookingForm
            content={content}
            dateRange={dateRange}
            returnTo={here}
            // isUsable() above guarantees a name and phone; the profile row also carries the email.
            member={{
              name: member.fullName ?? "",
              phone: member.phone ?? "",
              email: member.email ?? "",
            }}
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
              turnstileToken: "",
              notes: "",
              consent: false,
              website: "",
            }}
          />
        ) : (
          <MemberGateNotice next={here} message={memberGate.book} />
        )}
      </GlassCard>
    </AccountShell>
  );
}
