"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { ChoiceChips } from "@/frontend/components/forms/ChoiceChips";
import { Button } from "@/frontend/components/ui/Button";
import { FormField, controlClass } from "@/frontend/components/ui/FormField";
import { SelectControl } from "@/frontend/components/ui/SelectControl";
import type { BookPageContent } from "@/frontend/content/book";
import { cn } from "@/frontend/lib/cn";
import { CLINIC_RESPONSE_TEXT } from "@ayurshuddhi/shared/constants";
import {
  CONSULTATION_TYPES,
  NOTES_MAX,
  TIME_WINDOWS,
  bookingRequestSchema,
  type BookingRequest,
  type BookingRequestFormValues,
} from "@ayurshuddhi/shared/schemas/bookingRequest";
import type { FormResult } from "@ayurshuddhi/shared/schemas/result";
import { SERVICES } from "@ayurshuddhi/shared/services";

/** Give up on a request that hasn't answered after this long, so the form never hangs. */
const TIMEOUT_MS = 20_000;

type BookRequestFormProps = {
  content: BookPageContent;
  defaults: BookingRequestFormValues;
  /** The signed-in member's email: shown read-only; the server reads it from the session. */
  email: string;
  /** Today and today + 90 days in the clinic's time zone, for the date picker. */
  dateRange: { min: string; max: string };
};

const FIELDS: readonly FieldPath<BookingRequestFormValues>[] = [
  "service",
  "preferredDate",
  "timeWindow",
  "consultationType",
  "contactName",
  "contactPhone",
  "notes",
];

/** The consultation request form on /book. Posts to /api/book; the clinic confirms by phone or email. */
export function BookRequestForm({ content, defaults, email, dateRange }: BookRequestFormProps) {
  const router = useRouter();
  const { fields, errors: copy, confirmation } = content;
  const [reference, setReference] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<BookingRequestFormValues, unknown, BookingRequest>({
    resolver: zodResolver(bookingRequestSchema),
    defaultValues: defaults,
  });
  const notesLength = (useWatch({ control, name: "notes" }) ?? "").length;

  const onSubmit = handleSubmit(async (values) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch("/api/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
        signal: controller.signal,
      });
      // A proxy error page or an empty body is not JSON; treat it as a plain failure.
      const result = (await response.json().catch(() => null)) as FormResult | null;
      if (result?.ok) {
        setReference(result.reference ?? "");
        return;
      }
      const here = window.location.pathname + window.location.search;
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(here)}`);
        return;
      }
      if (
        response.status === 403 &&
        (result?.code === "profile_incomplete" || result?.code === "consent_required")
      ) {
        router.push(`/signup?complete=1&next=${encodeURIComponent(here)}`);
        return;
      }
      for (const [field, messages] of Object.entries(result?.fieldErrors ?? {})) {
        const message = messages?.[0];
        if (message && (FIELDS as readonly string[]).includes(field)) {
          setError(field as FieldPath<BookingRequestFormValues>, { message });
        }
      }
      const code = result?.code;
      const message =
        code === "duplicate_request" || code === "too_many_open" || code === "rate_limited"
          ? copy[code]
          : response.status === 400
            ? copy.invalid
            : copy.failed;
      setError("root", { type: code ?? String(response.status), message });
    } catch {
      setError("root", { message: controller.signal.aborted ? copy.timeout : copy.offline });
    } finally {
      clearTimeout(timer);
    }
  });

  if (reference !== null) {
    return (
      <div role="status" className="flex flex-col gap-4 text-cream">
        <p className="text-h5">{confirmation.title}</p>
        {reference ? (
          <p className="text-body">
            {confirmation.referenceLabel}:{" "}
            <strong className="font-semibold tracking-wide">{reference}</strong>
          </p>
        ) : null}
        <p className="text-body">{confirmation.notConfirmed}</p>
        <p className="text-body">{CLINIC_RESPONSE_TEXT}.</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button href="/profile">{confirmation.profileLabel}</Button>
          <button
            type="button"
            className="link-underline min-h-11 text-small text-accent-soft"
            onClick={() => {
              reset(defaults);
              setReference(null);
            }}
          >
            {confirmation.anotherLabel}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <div className="grid gap-6 md:grid-cols-2">
        <FormField label={fields.service} htmlFor="book-service" error={errors.service?.message}>
          <SelectControl
            id="book-service"
            aria-invalid={errors.service ? true : undefined}
            aria-describedby={errors.service ? "book-service-error" : undefined}
            {...register("service")}
          >
            {SERVICES.map((service) => (
              <option key={service.slug} value={service.slug} className="bg-ink text-cream">
                {service.name}
              </option>
            ))}
          </SelectControl>
        </FormField>

        <FormField
          label={fields.preferredDate}
          htmlFor="book-date"
          error={errors.preferredDate?.message}
        >
          <input
            id="book-date"
            type="date"
            min={dateRange.min}
            max={dateRange.max}
            aria-invalid={errors.preferredDate ? true : undefined}
            aria-describedby={errors.preferredDate ? "book-date-error" : undefined}
            className={controlClass}
            {...register("preferredDate")}
          />
        </FormField>
      </div>

      <ChoiceChips
        legend={fields.timeWindow}
        name="book-time-window"
        options={TIME_WINDOWS.map((value) => ({ value, label: content.timeWindows[value] }))}
        registration={register("timeWindow")}
        error={errors.timeWindow?.message}
      />

      <ChoiceChips
        legend={fields.consultationType}
        name="book-consultation-type"
        options={CONSULTATION_TYPES.map((value) => ({
          value,
          label: content.consultationTypes[value],
        }))}
        registration={register("consultationType")}
        error={errors.consultationType?.message}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <FormField
          label={fields.contactName.label}
          htmlFor="book-name"
          error={errors.contactName?.message}
        >
          <input
            id="book-name"
            type="text"
            autoComplete="name"
            placeholder={fields.contactName.placeholder}
            aria-invalid={errors.contactName ? true : undefined}
            aria-describedby={errors.contactName ? "book-name-error" : undefined}
            className={controlClass}
            {...register("contactName")}
          />
        </FormField>

        <FormField
          label={fields.contactPhone.label}
          htmlFor="book-phone"
          error={errors.contactPhone?.message}
        >
          <input
            id="book-phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            placeholder={fields.contactPhone.placeholder}
            aria-invalid={errors.contactPhone ? true : undefined}
            aria-describedby={errors.contactPhone ? "book-phone-error" : undefined}
            className={controlClass}
            {...register("contactPhone")}
          />
        </FormField>
      </div>

      <FormField label={fields.email.label} htmlFor="book-email">
        <input
          id="book-email"
          type="email"
          value={email}
          readOnly
          aria-describedby="book-email-note"
          className={controlClass}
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
          rows={4}
          maxLength={NOTES_MAX}
          placeholder={fields.notes.placeholder}
          aria-invalid={errors.notes ? true : undefined}
          aria-describedby={cn("book-notes-count", errors.notes && "book-notes-error")}
          className={cn(controlClass, "min-h-28 resize-y")}
          {...register("notes")}
        />
        <p id="book-notes-count" className="self-end text-small text-cream/85" aria-live="polite">
          {notesLength}/{NOTES_MAX}
        </p>
      </FormField>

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
          {errors.root.type === "duplicate_request" || errors.root.type === "too_many_open" ? (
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
