"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch, type FieldPath, type Resolver } from "react-hook-form";
import { CheckboxField } from "@/frontend/components/forms/CheckboxField";
import { ChoiceChips } from "@/frontend/components/forms/ChoiceChips";
import { Button } from "@/frontend/components/ui/Button";
import { FormField, controlClass } from "@/frontend/components/ui/FormField";
import { SelectControl } from "@/frontend/components/ui/SelectControl";
import type { BookPageContent } from "@/frontend/content/book";
import { cn } from "@/frontend/lib/cn";
import { formatClinicDay, formatClinicTime, isIsoDate } from "@ayurshuddhi/shared/dates";
import { formatRupees } from "@ayurshuddhi/shared/money";
import {
  NOTES_MAX,
  SLOT_TAKEN,
  bookingFieldsSchema,
  type BookingConfirmation,
  type BookingFields,
  type BookingFormValues,
} from "@ayurshuddhi/shared/schemas/bookingRequest";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";

/** Give up on a request that hasn't answered after this long, so the form never hangs. */
const TIMEOUT_MS = 20_000;

/** A service as /book offers it: public catalog fields only. */
export type BookingServiceOption = {
  slug: string;
  name: string;
  serviceId: string;
  /** The practitioner whose slots are shown; the server books with the same one. */
  practitionerId: string;
  durationMinutes: number;
  pricePaise: number;
};

type Slot = { starts_at: string; ends_at: string };

type BookingFormProps = {
  content: BookPageContent;
  services: readonly BookingServiceOption[];
  /** Prefilled from the query (service, date) and, when signed in, the member's profile. */
  defaults: BookingFormValues;
  /** Today and today + 60 days in the clinic's time zone, for the date picker. */
  dateRange: { min: string; max: string };
  signedIn: boolean;
};

const FIELDS: readonly FieldPath<BookingFormValues>[] = [
  "serviceSlug",
  "date",
  "startsAt",
  "name",
  "phone",
  "email",
  "notes",
  "consent",
];

/** Server codes with their own message in the page copy. */
const CODED_ERRORS = [
  "DUPLICATE_SUBMISSION",
  "too_many_upcoming",
  "too_many_today",
  "service_unavailable",
] as const;
type CodedError = (typeof CODED_ERRORS)[number];
const isCodedError = (code: string | undefined): code is CodedError =>
  (CODED_ERRORS as readonly (string | undefined)[]).includes(code);

/**
 * The booking form on /book, for guests and signed-in members alike. Slots come from
 * GET /api/availability for the chosen service and date; the form posts to /api/book.
 *
 * Every submission carries an idempotency key, made once and reused for every retry of that
 * submission (a double click or a network retry books once). After "That slot was just taken"
 * the patient's details stay, the day's slots reload and the next attempt gets a new key.
 */
export function BookingForm({
  content,
  services,
  defaults,
  dateRange,
  signedIn,
}: BookingFormProps) {
  const { fields, slots: slotCopy, errors: copy, confirmation } = content;
  const [booked, setBooked] = useState<BookingConfirmation | null>(null);
  const [reloads, setReloads] = useState(0);
  const [slotState, setSlotState] = useState<{ key: string; slots: Slot[] | null }>({
    key: "",
    slots: null,
  });
  const idempotencyKey = useRef<string | null>(null);
  const inFlight = useRef(false);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<BookingFormValues, unknown, BookingFields>({
    // The checkbox's form value is a boolean; the schema only accepts `true`.
    resolver: zodResolver(bookingFieldsSchema) as unknown as Resolver<
      BookingFormValues,
      unknown,
      BookingFields
    >,
    defaultValues: defaults,
  });
  const serviceSlug = useWatch({ control, name: "serviceSlug" });
  const date = useWatch({ control, name: "date" });
  const notesLength = (useWatch({ control, name: "notes" }) ?? "").length;
  const service = services.find((option) => option.slug === serviceSlug);

  // Which slots to show: one request per service, date and reload.
  const query =
    service && isIsoDate(date) && date >= dateRange.min && date <= dateRange.max
      ? new URLSearchParams({
          practitionerId: service.practitionerId,
          serviceId: service.serviceId,
          date,
        }).toString()
      : null;
  const slotsKey = query ? `${query}#${reloads}` : null;

  useEffect(() => {
    if (!query || !slotsKey) return;
    const controller = new AbortController();
    fetch(`/api/availability?${query}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as { slots?: unknown } | null;
        if (!response.ok || !Array.isArray(body?.slots)) throw new Error("availability");
        setSlotState({ key: slotsKey, slots: body.slots as Slot[] });
      })
      .catch(() => {
        if (!controller.signal.aborted) setSlotState({ key: slotsKey, slots: null });
      });
    return () => controller.abort();
  }, [query, slotsKey]);

  const slotsStatus = !slotsKey
    ? "idle"
    : slotState.key !== slotsKey
      ? "loading"
      : slotState.slots === null
        ? "error"
        : slotState.slots.length > 0
          ? "ready"
          : "empty";

  /** A new choice of service or date invalidates the chosen time. */
  const clearSlot = () => setValue("startsAt", "");

  async function submitBooking(values: BookingFields) {
    if (inFlight.current) return;
    inFlight.current = true;
    // Once per submission: kept for retries, replaced only when this submission is settled.
    idempotencyKey.current ??= crypto.randomUUID();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch("/api/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, idempotencyKey: idempotencyKey.current }),
        signal: controller.signal,
      });
      // A proxy error page or an empty body is not JSON; treat it as a plain failure.
      const result = (await response.json().catch(() => null)) as FormResult | null;
      if (result?.ok && result.booking) {
        idempotencyKey.current = null;
        setBooked(result.booking);
        return;
      }
      const code = result && !result.ok ? result.code : undefined;
      if (response.status === 409 && code === SLOT_TAKEN.code) {
        // Keep everything typed; offer the day's remaining times with a fresh key.
        idempotencyKey.current = null;
        clearSlot();
        setReloads((count) => count + 1);
        setError("root", { type: code, message: SLOT_TAKEN.message });
        return;
      }
      if (code === "DUPLICATE_SUBMISSION") idempotencyKey.current = null;
      for (const [field, messages] of Object.entries(
        (result && !result.ok && result.fieldErrors) || {},
      )) {
        const message = messages?.[0];
        if (message && (FIELDS as readonly string[]).includes(field)) {
          setError(field as FieldPath<BookingFormValues>, { message });
        }
      }
      const message = isCodedError(code)
        ? copy[code]
        : response.status === 400
          ? copy.invalid
          : copy.failed;
      setError("root", { type: code ?? String(response.status), message });
    } catch {
      // The booking may or may not have gone through: the key stays, so trying again is safe.
      setError("root", { message: controller.signal.aborted ? copy.timeout : copy.offline });
    } finally {
      clearTimeout(timer);
      inFlight.current = false;
    }
  }

  if (booked) {
    return (
      <div role="status" className="flex flex-col gap-6 text-cream">
        <p className="text-h5">{confirmation.title}</p>
        <dl className="grid gap-4 sm:grid-cols-2">
          {[
            { label: confirmation.referenceLabel, value: booked.reference, strong: true },
            { label: confirmation.serviceLabel, value: booked.serviceName },
            {
              label: confirmation.whenLabel,
              value: `${formatClinicDay(booked.startsAt)}, ${formatClinicTime(booked.startsAt)}`,
            },
            { label: confirmation.amountLabel, value: formatRupees(booked.pricePaise) },
          ].map((item) => (
            <div key={item.label} className="flex min-w-0 flex-col gap-1">
              <dt className="text-small text-cream/85">{item.label}</dt>
              <dd
                className={cn(
                  "wrap-break-word text-body-l",
                  item.strong && "font-semibold tracking-wide",
                )}
              >
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
        <p className="text-body">{confirmation.note}</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          {signedIn ? <Button href="/profile">{confirmation.profileLabel}</Button> : null}
          <button
            type="button"
            className="link-underline min-h-11 text-small text-accent-soft"
            onClick={() => {
              // A new booking: same patient details, new time.
              const { name, phone, email } = getValues();
              reset({ ...defaults, name, phone, email, date: "", startsAt: "", consent: false });
              setReloads((count) => count + 1);
              setBooked(null);
            }}
          >
            {confirmation.anotherLabel}
          </button>
        </div>
      </div>
    );
  }

  if (services.length === 0) {
    return <p className="text-body">{content.noServices}</p>;
  }

  return (
    <form
      noValidate
      onSubmit={(event) => handleSubmit(submitBooking)(event)}
      className="flex flex-col gap-6"
    >
      <div className="grid gap-6 md:grid-cols-2">
        <FormField
          label={fields.service}
          htmlFor="book-service"
          error={errors.serviceSlug?.message}
        >
          <SelectControl
            id="book-service"
            aria-invalid={errors.serviceSlug ? true : undefined}
            aria-describedby={cn("book-price", errors.serviceSlug && "book-service-error")}
            {...register("serviceSlug", { onChange: clearSlot })}
          >
            {services.length > 1 ? (
              <option value="" className="bg-ink text-cream">
                {fields.servicePlaceholder}
              </option>
            ) : null}
            {services.map((option) => (
              <option key={option.slug} value={option.slug} className="bg-ink text-cream">
                {option.name}
              </option>
            ))}
          </SelectControl>
          <p id="book-price" className="text-small text-cream/85" aria-live="polite">
            {service
              ? `${formatRupees(service.pricePaise)} · ${content.price.payableAtClinic} · ${service.durationMinutes} minutes`
              : content.price.payableAtClinic}
          </p>
        </FormField>

        <FormField label={fields.date} htmlFor="book-date" error={errors.date?.message}>
          <input
            id="book-date"
            type="date"
            min={dateRange.min}
            max={dateRange.max}
            aria-invalid={errors.date ? true : undefined}
            aria-describedby={errors.date ? "book-date-error" : undefined}
            className={controlClass}
            {...register("date", { onChange: clearSlot })}
          />
        </FormField>
      </div>

      {slotsStatus === "ready" ? (
        <ChoiceChips
          legend={fields.slots}
          name="book-slot"
          options={(slotState.slots ?? []).map((slot) => ({
            value: slot.starts_at,
            label: formatClinicTime(slot.starts_at),
          }))}
          registration={register("startsAt")}
          error={errors.startsAt?.message}
        />
      ) : (
        <div className="flex flex-col gap-2" aria-live="polite">
          <p className="text-body text-cream">{fields.slots}</p>
          <p className="text-small text-cream/85">
            {slotsStatus === "loading"
              ? slotCopy.loading
              : slotsStatus === "empty"
                ? slotCopy.empty
                : slotsStatus === "error"
                  ? slotCopy.error
                  : slotCopy.chooseFirst}
          </p>
          {slotsStatus === "error" ? (
            <button
              type="button"
              className="link-underline min-h-11 self-start text-small text-accent-soft"
              onClick={() => setReloads((count) => count + 1)}
            >
              {slotCopy.retry}
            </button>
          ) : null}
          {errors.startsAt?.message ? (
            <p id="book-slot-error" role="alert" className="text-small text-accent-soft">
              {errors.startsAt.message}
            </p>
          ) : null}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <FormField label={fields.name.label} htmlFor="book-name" error={errors.name?.message}>
          <input
            id="book-name"
            type="text"
            autoComplete="name"
            placeholder={fields.name.placeholder}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "book-name-error" : undefined}
            className={controlClass}
            {...register("name")}
          />
        </FormField>

        <FormField label={fields.phone.label} htmlFor="book-phone" error={errors.phone?.message}>
          <input
            id="book-phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            placeholder={fields.phone.placeholder}
            aria-invalid={errors.phone ? true : undefined}
            aria-describedby={errors.phone ? "book-phone-error" : undefined}
            className={controlClass}
            {...register("phone")}
          />
        </FormField>
      </div>

      <FormField
        label={fields.email.label}
        htmlFor="book-email"
        optional
        error={errors.email?.message}
      >
        <input
          id="book-email"
          type="email"
          autoComplete="email"
          placeholder={fields.email.placeholder}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={cn("book-email-note", errors.email && "book-email-error")}
          className={controlClass}
          {...register("email")}
        />
        <p id="book-email-note" className="text-small text-cream/85">
          {fields.email.note}
        </p>
      </FormField>

      <FormField
        label={fields.notes.label}
        htmlFor="book-notes"
        optional
        error={errors.notes?.message}
      >
        <textarea
          id="book-notes"
          rows={3}
          maxLength={NOTES_MAX}
          placeholder={fields.notes.placeholder}
          aria-invalid={errors.notes ? true : undefined}
          aria-describedby={cn(
            "book-notes-note book-notes-count",
            errors.notes && "book-notes-error",
          )}
          className={cn(controlClass, "min-h-24 resize-y")}
          {...register("notes")}
        />
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-small text-cream/85">
          <p id="book-notes-note">{fields.notes.note}</p>
          <p id="book-notes-count" aria-live="polite">
            {notesLength}/{NOTES_MAX}
          </p>
        </div>
      </FormField>

      <CheckboxField id="book-consent" error={errors.consent?.message} {...register("consent")}>
        {fields.consent.before}
        <Link
          href={fields.consent.privacyHref}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          {fields.consent.privacyLabel}
          <span className="sr-only"> (opens in a new tab)</span>
        </Link>
        {fields.consent.after}
      </CheckboxField>

      {/* Honeypot: hidden from people and assistive tech, bots fill it in. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="book-website">Website</label>
        <input
          id="book-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          {...register("website")}
        />
      </div>

      {errors.root?.message ? (
        <p role="alert" className="text-small text-accent-soft">
          {errors.root.message}
          {signedIn && errors.root.type === "too_many_upcoming" ? (
            <>
              {" "}
              <Link href="/profile" className="underline underline-offset-2">
                {confirmation.profileLabel}
              </Link>
            </>
          ) : null}
        </p>
      ) : null}

      <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className="w-fit">
        {isSubmitting ? content.submitting : content.submit}
      </Button>
    </form>
  );
}
