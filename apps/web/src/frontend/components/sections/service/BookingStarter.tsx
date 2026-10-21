import { BookingStarterForm } from "@/frontend/components/forms/BookingStarterForm";
import { Reveal } from "@/frontend/components/ui/Reveal";
import { glassCardClass } from "@/frontend/components/ui/GlassCard";
import { cn } from "@/frontend/lib/cn";
import { MediaPlaceholder } from "@/frontend/components/ui/MediaPlaceholder";
import { ScrollToHash } from "@/frontend/components/ui/ScrollToHash";
import { getService, type ServiceSlug } from "@ayurshuddhi/shared/services";

type BookingStarterProps = {
  service: ServiceSlug;
  imageLabel: string;
  imageSrc?: string;
};

/**
 * Figma: Booking. The glass card over a full-bleed photo on every service page. It only starts a
 * booking: an optional date, then /book (with the service and date filled in) takes the booking.
 */
export function BookingStarter({ service, imageLabel, imageSrc }: BookingStarterProps) {
  const { name, durationMinutes } = getService(service);
  return (
    <section
      aria-labelledby="book-heading"
      // Phones: as tall as the card. From md up the photo gets its full Figma height.
      className="relative px-5 pb-12 pt-12 md:min-h-[824px] md:pb-6 lg:min-h-[900px] lg:px-8 lg:pb-[136px] lg:pt-40"
    >
      <ScrollToHash id="book" />
      <MediaPlaceholder label={imageLabel} src={imageSrc} decorative className="absolute inset-0" />
      <Reveal
        id="book"
        className={cn(
          glassCardClass,
          "relative flex w-full flex-col gap-4 lg:w-[736px] lg:max-w-full lg:gap-6",
        )}
      >
        <h2 id="book-heading" className="text-h5 text-cream lg:text-h2">
          Book {name}
        </h2>
        <p className="max-w-[495px] text-body text-cream">
          In person or online
          {durationMinutes ? ` · ${durationMinutes} minutes` : null}
        </p>
        <BookingStarterForm service={service} />
      </Reveal>
    </section>
  );
}
