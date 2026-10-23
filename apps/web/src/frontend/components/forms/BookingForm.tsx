"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch, type FieldPath, type Resolver } from "react-hook-form";
import { BookingConfirmed, BookingSummary } from "@/frontend/components/forms/BookingConfirmed";
import { CheckboxField } from "@/frontend/components/forms/CheckboxField";
import { ChoiceChips } from "@/frontend/components/forms/ChoiceChips";
import {
  TurnstileField,
  type TurnstileFieldHandle,
} from "@/frontend/components/forms/TurnstileField";
import { Button } from "@/frontend/components/ui/Button";
import { FormField, controlClass, textLinkClass } from "@/frontend/components/ui/FormField";
import { SelectControl } from "@/frontend/components/ui/SelectControl";
import type { BookPageContent } from "@/frontend/content/book";
import { cn } from "@/frontend/lib/cn";
import { formatClinicDayChip, formatClinicTime, isIsoDate } from "@ayurshuddhi/shared/dates";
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
};

type Slot = { starts_at: string; ends_at: string };
type Day = { date: string; hasSlots: boolean };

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

/** GETs `url` as JSON, again whenever `reloads` changes; "idle" while there is no url. */
function useJson<T>(url: string | null, reloads: number) {
  const key = url ? `${url}#${reloads}` : "";
  const [state, setState] = useState<{ key: string; data: T | null }>({ key: "", data: null });
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    fetch(url, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(url);
        setState({ key, data: (await response.json()) as T });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ key, data: null });
      });
    return () => controller.abort();
  }, [url, key]);
  if (!url) return { status: "idle", data: null } as const;
  if (state.key !== key) return { status: "loading", data: null } as const;
  return state.data
    ? ({ status: "ready", data: state.data } as const)
    : ({ status: "error", data: null } as const);
}

/**
 * The booking form on /book, for guests and signed-in members alike. The next 14 days come from
 * GET /api/availability/days, the chosen day's times from GET /api/availability; the form posts
 * to /api/book.
 *
 * Every submission carries an idempotency key, made once and reused for every retry of that
 * submission (a double click or a network retry books once). After "That slot was just taken"
 * the patient's details stay, the days and times reload and the next attempt gets a new key.
 */
export function BookingForm({
  content,
  services,
  defaults,
  dateRange,
  signedIn,
}: BookingFormProps) {
  const { fields, slots: slotCopy, errors: copy } = content;
  const [booked, setBooked] = useState<BookingConfirmation | null>(null);
  const [reloads, setReloads] = useState(0);
  const idempotencyKey = useRef<string | null>(null);
  const turnstile = useRef<TurnstileFieldHandle>(null);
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
  const startsAt = useWatch({ control, name: "startsAt" });
  const token = useWatch({ control, name: "turnstileToken" });
  const notesLength = (useWatch({ control, name: "notes" }) ?? "").length;
  const service = services.find((option) => option.slug === serviceSlug);

  const catalog = service
    ? new URLSearchParams({ practitionerId: service.practitionerId, serviceId: service.serviceId })
    : null;
  const dateOk = isIsoDate(date) && date >= dateRange.min && date <= dateRange.max;
  const days = useJson<{ days: Day[] }>(
    catalog ? `/api/availability/days?${catalog}` : null,
    reloads,
  );
  const slots = useJson<{ slots: Slot[] }>(
    catalog && dateOk ? `/api/availability?${catalog}&date=${date}` : null,
    reloads,
  );
  const slot = slots.data?.slots.find((option) => option.starts_at === startsAt);

  // Start on the earliest day with an open slot, unless a day was already chosen.
  const firstOpen = days.data?.days.find((day) => day.hasSlots)?.date;
  useEffect(() => {
    if (firstOpen && !date) setValue("date", firstOpen);
  }, [firstOpen, date, setValue]);

  /** A new choice of service or date invalidates the chosen time. */
  const clearSlot = () => setValue("startsAt", "");

  const slotsAnnouncement =
    slots.status === "loading"
      ? slotCopy.loading
      : slots.status === "error"
        ? slotCopy.error
        : slots.data?.slots.length
          ? `${slots.data.slots.length} ${slotCopy.available}`
          : slots.status === "ready"
            ? `${slotCopy.empty.before}${content.clinic.phone}${slotCopy.empty.after}`
            : "";

  async function submitBooking(values: BookingFields) {
    if (inFlight.current) return;
    inFlight.current = true;
    // The token in `values` is spent by this request: get a new one while it is in flight.
    turnstile.current?.reset();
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
        // Keep everything typed; offer the remaining days and times with a fresh key.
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
          setError(field as FieldPath<BookingFormValues>, { message }, { shouldFocus: true });
        }
      }
      const message =
        code === "turnstile_failed" && result && !result.ok
          ? result.message
          : isCodedError(code)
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
      <BookingConfirmed
        booking={booked}
        content={content}
        signedIn={signedIn}
        onAnother={() => {
          // A new booking: same patient details, new time.
          const { name, phone, email } = getValues();
          reset({ ...defaults, name, phone, email, date: "", startsAt: "", consent: false });
          setReloads((count) => count + 1);
          setBooked(null);
        }}
      />
    );
  }

  if (services.length === 0) {
    return <p className="text-body">{content.noServices}</p>;
  }

  const phoneLink = (
    <a href={content.clinic.phoneHref} className={textLinkClass}>
      {content.clinic.phone}
    </a>
  );

  return (
    <form
      noValidate
      // Failed validation focuses the first invalid field (react-hook-form's shouldFocusError).
      onSubmit={(event) => handleSubmit(submitBooking)(event)}
      className="flex flex-col gap-6"
    >
      {services.length === 1 && service ? (
        <div className="flex flex-col gap-1">
          <p className="text-body text-cream">{fields.service}</p>
          <p className="text-body-l">
            {service.name} · {service.durationMinutes} {fields.minutes}
          </p>
        </div>
      ) : (
        <FormField
          label={fields.service}
          htmlFor="book-service"
          error={errors.serviceSlug?.message}
        >
          <SelectControl
            id="book-service"
            aria-invalid={errors.serviceSlug ? true : undefined}
            aria-describedby={errors.serviceSlug ? "book-service-error" : undefined}
            {...register("serviceSlug", { onChange: clearSlot })}
          >
            <option value="" className="bg-ink text-cream">
              {fields.servicePlaceholder}
            </option>
            {services.map((option) => (
              <option key={option.slug} value={option.slug} className="bg-ink text-cream">
                {option.name} · {option.durationMinutes} {fields.minutes}
              </option>
            ))}
          </SelectControl>
        </FormField>
      )}

      {days.status === "ready" ? (
        <ChoiceChips
          legend={fields.date}
          name="book-day"
          options={days.data.days.map((day) => ({
            value: day.date,
            label: formatClinicDayChip(day.date),
            disabled: !day.hasSlots,
            note: day.hasSlots ? undefined : fields.unavailable,
          }))}
          registration={register("date", { onChange: clearSlot })}
          strip
        />
      ) : days.status === "loading" ? (
        <p className="text-small text-cream/85">{content.days.loading}</p>
      ) : null}

      <FormField
        label={fields.otherDate}
        htmlFor="book-date"
        error={errors.date?.message}
        className="sm:max-w-xs"
      >
        <input
          id="book-date"
          type="date"
          min={dateRange.min}
          max={dateRange.max}
          value={date}
          onChange={(event) => {
            setValue("date", event.target.value, { shouldValidate: Boolean(errors.date) });
            clearSlot();
          }}
          aria-invalid={errors.date ? true : undefined}
          aria-describedby={errors.date ? "book-date-error" : undefined}
          className={controlClass}
        />
      </FormField>

      <div className="flex flex-col gap-2">
        {slots.status === "ready" && slots.data.slots.length > 0 ? (
          <ChoiceChips
            legend={fields.slots}
            name="book-slot"
            options={slots.data.slots.map((option) => ({
              value: option.starts_at,
              label: formatClinicTime(option.starts_at),
            }))}
            registration={register("startsAt")}
            error={errors.startsAt?.message}
          />
        ) : (
          <>
            <p className="text-body text-cream">{fields.slots}</p>
            <p className="text-small text-cream/85">
              {slots.status === "loading" ? (
                slotCopy.loading
              ) : slots.status === "error" ? (
                slotCopy.error
              ) : slots.status === "ready" ? (
                <>
                  {slotCopy.empty.before}
                  {phoneLink}
                  {slotCopy.empty.after}
                </>
              ) : (
                slotCopy.chooseFirst
              )}
            </p>
            {slots.status === "error" ? (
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
          </>
        )}
        <p className="sr-only" aria-live="polite">
          {slotsAnnouncement}
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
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
          <div className="relative">
            <span
              id="book-phone-prefix"
              className="pointer-events-none absolute left-6 top-1/2 -translate-y-1/2 text-body text-white md:text-small"
            >
              {fields.phone.prefix}
            </span>
            <input
              id="book-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder={fields.phone.placeholder}
              aria-invalid={errors.phone ? true : undefined}
              aria-describedby={cn("book-phone-prefix", errors.phone && "book-phone-error")}
              className={cn(controlClass, "pl-16")}
              {...register("phone")}
            />
          </div>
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
          className={textLinkClass}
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

      <div aria-live="polite">
        {service && slot ? (
          <BookingSummary
            serviceName={service.name}
            startsAt={slot.starts_at}
            endsAt={slot.ends_at}
            content={content}
          />
        ) : null}
      </div>

      {errors.root?.message ? (
        <p role="alert" className="text-small text-accent-soft">
          {errors.root.message}
          {signedIn && errors.root.type === "too_many_upcoming" ? (
            <>
              {" "}
              <Link href="/profile" className={textLinkClass}>
                {content.confirmation.profileLabel}
              </Link>
            </>
          ) : null}
        </p>
      ) : null}

      <TurnstileField ref={turnstile} onToken={(value) => setValue("turnstileToken", value)} />

      <Button
        type="submit"
        disabled={isSubmitting || !token}
        aria-busy={isSubmitting}
        className="w-full md:w-fit"
      >
        {isSubmitting ? content.submitting : content.submit}
      </Button>
    </form>
  );
}
