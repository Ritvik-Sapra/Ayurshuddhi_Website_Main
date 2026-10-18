import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentMember, isUsable } from "@/backend/services/profile";
import { BookRequestForm } from "@/frontend/components/forms/BookRequestForm";
import { AccountShell } from "@/frontend/components/layout/AccountShell";
import { GlassCard } from "@/frontend/components/ui/GlassCard";
import { getBookPage } from "@/frontend/content";
import { isIsoDate } from "@ayurshuddhi/shared/dates";
import { bookingDateRange } from "@ayurshuddhi/shared/schemas/bookingRequest";
import { normaliseIndianMobile } from "@ayurshuddhi/shared/schemas/phone";
import { SERVICES, isServiceSlug } from "@ayurshuddhi/shared/services";

export const metadata: Metadata = {
  title: "Book a Consultation",
  description:
    "Request a consultation at AyurshuddhiWellness in Greater Noida. Choose a service, date and time of day; the clinic confirms with you by phone or email.",
  alternates: { canonical: "/book" },
  robots: { index: false, follow: true },
};

const first = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");

/**
 * /book: one consultation request form for every service. Members only; `?service=` and
 * `?date=` preselect the form when valid.
 */
export default async function BookPage({ searchParams }: PageProps<"/book">) {
  const params = await searchParams;
  const service = first(params.service);
  const date = first(params.date);

  // This page with its query, to come back to after logging in or finishing the profile.
  const query = new URLSearchParams();
  if (service) query.set("service", service);
  if (date) query.set("date", date);
  const here = encodeURIComponent(query.size ? `/book?${query}` : "/book");

  const member = await getCurrentMember();
  if (!member) redirect(`/login?next=${here}`);
  // Profile incomplete or consent missing, withdrawn or for an older version: sort that out first.
  if (!isUsable(member)) redirect(`/signup?complete=1&next=${here}`);

  const content = await getBookPage();
  const dateRange = bookingDateRange();
  const dateIsBookable = isIsoDate(date) && date >= dateRange.min && date <= dateRange.max;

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
        <BookRequestForm
          content={content}
          email={member.email ?? ""}
          dateRange={dateRange}
          defaults={{
            service: isServiceSlug(service) ? service : SERVICES[0].slug,
            preferredDate: dateIsBookable ? date : "",
            timeWindow: "any",
            consultationType: "in_person",
            contactName: member.fullName ?? "",
            contactPhone:
              (member.phone && normaliseIndianMobile(member.phone)) || member.phone || "",
            notes: "",
            website: "",
          }}
        />
      </GlassCard>
    </AccountShell>
  );
}
