"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Button } from "@/frontend/components/ui/Button";
import { FormField, controlClass } from "@/frontend/components/ui/FormField";
import { bookingDateRange } from "@ayurshuddhi/shared/schemas/bookingRequest";
import type { ServiceSlug } from "@ayurshuddhi/shared/services";

/** The bookable range as "min|max", read in the browser (service pages are static, built once). */
const subscribe = () => () => {};
const getRange = () => {
  const { min, max } = bookingDateRange();
  return `${min}|${max}`;
};
const getServerRange = () => "";

/**
 * Optional preferred date, then on to /book with the service (and date) filled in. Nothing is
 * sent or stored here. A plain GET form, so it still works before the script loads.
 */
export function BookingStarterForm({ service }: { service: ServiceSlug }) {
  const router = useRouter();
  const [min, max] = useSyncExternalStore(subscribe, getRange, getServerRange).split("|");

  return (
    <form
      action="/book"
      method="get"
      className="flex flex-col gap-4 lg:gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        const date = new FormData(event.currentTarget).get("date");
        const query = new URLSearchParams({ service });
        if (typeof date === "string" && date) query.set("date", date);
        router.push(`/book?${query}`);
      }}
    >
      <input type="hidden" name="service" value={service} />
      <FormField label="Preferred date" htmlFor={`book-${service}-date`} optional>
        <input
          id={`book-${service}-date`}
          name="date"
          type="date"
          min={min || undefined}
          max={max || undefined}
          className={controlClass}
        />
      </FormField>
      <Button type="submit" className="w-full md:w-fit">
        Continue to booking
      </Button>
    </form>
  );
}
