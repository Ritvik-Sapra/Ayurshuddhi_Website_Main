"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/frontend/components/ui/Button";
import { FormField, controlClass } from "@/frontend/components/ui/FormField";
import { CountedTextarea } from "@/frontend/components/ui/CountedTextarea";
import { SelectControl } from "@/frontend/components/ui/SelectControl";
import { cn } from "@/frontend/lib/cn";
import {
  TurnstileField,
  type TurnstileFieldHandle,
} from "@/frontend/components/forms/TurnstileField";
import { MemberGateNotice } from "@/frontend/components/forms/MemberGateNotice";
import { useFormSubmit } from "@/frontend/lib/useFormSubmit";
import { completeProfileHref } from "@/frontend/lib/completeProfileHref";
import { useMemberGate } from "@/frontend/lib/useMemberGate";
import { CONTACT_SUBJECTS } from "@ayurshuddhi/shared/constants";
import { contactSchema, type ContactInput } from "@ayurshuddhi/shared/schemas/contact";
import { LIMITS } from "@ayurshuddhi/shared/schemas/limits";

/** Contact form. Same styling and submit flow as the booking form; posts to /api/contact. */
export function ContactForm({ className }: { className?: string }) {
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      subject: "General Inquiry",
      message: "",
      website: "",
      turnstileToken: "",
    },
  });
  const turnstile = useRef<TurnstileFieldHandle>(null);
  const token = useWatch({ control, name: "turnstileToken" });
  const message = useWatch({ control, name: "message" }) ?? "";

  const router = useRouter();
  const gate = useMemberGate();
  const { status, setStatus, serverError, submit } = useFormSubmit<ContactInput>(
    "/api/contact",
    setError,
    {
      onUnauthorized: () => gate.showNotice(),
      onProfileIncomplete: () =>
        router.push(
          completeProfileHref(
            window.location.pathname + window.location.search + window.location.hash,
          ),
        ),
    },
  );

  if (status === "sent") {
    return (
      <div role="status" className={cn("flex flex-col gap-4 text-cream", className)}>
        <p className="font-heading text-h5 font-medium">Thank you. Your message is on its way.</p>
        <p className="text-body">We&rsquo;ll get back to you as soon as we can.</p>
        <button
          type="button"
          className="link-underline w-fit text-small text-accent-soft"
          onClick={() => {
            reset();
            setStatus("idle");
          }}
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-4 lg:gap-6", className)}>
      {gate.notice ? <MemberGateNotice /> : null}
      <form
        noValidate
        onSubmit={(event) =>
          handleSubmit(async (values) => {
            // The token in `values` is spent by this request: get a new one while it is in flight.
            turnstile.current?.reset();
            if (gate.blocked) gate.showNotice();
            else await submit(values);
          })(event)
        }
        className="flex flex-col gap-4 lg:gap-6"
        {...gate.captureProps}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <FormField label="Full Name" htmlFor="contact-name" error={errors.fullName?.message}>
            <input
              id="contact-name"
              type="text"
              maxLength={LIMITS.NAME}
              autoComplete="name"
              placeholder="Your full name"
              aria-invalid={errors.fullName ? true : undefined}
              aria-describedby={errors.fullName ? "contact-name-error" : undefined}
              className={controlClass}
              {...register("fullName")}
            />
          </FormField>

          <FormField label="Email" htmlFor="contact-email" error={errors.email?.message}>
            <input
              id="contact-email"
              type="email"
              maxLength={LIMITS.EMAIL}
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? "contact-email-error" : undefined}
              className={controlClass}
              {...register("email")}
            />
          </FormField>

          <FormField label="Phone" htmlFor="contact-phone" optional error={errors.phone?.message}>
            <input
              id="contact-phone"
              type="tel"
              maxLength={LIMITS.PHONE}
              autoComplete="tel"
              placeholder="+91 98765 43210"
              aria-invalid={errors.phone ? true : undefined}
              aria-describedby={errors.phone ? "contact-phone-error" : undefined}
              className={controlClass}
              {...register("phone")}
            />
          </FormField>

          <FormField label="Subject" htmlFor="contact-subject" error={errors.subject?.message}>
            <SelectControl
              id="contact-subject"
              aria-invalid={errors.subject ? true : undefined}
              aria-describedby={errors.subject ? "contact-subject-error" : undefined}
              {...register("subject")}
            >
              {CONTACT_SUBJECTS.map((subject) => (
                <option key={subject} value={subject} className="bg-ink text-cream">
                  {subject}
                </option>
              ))}
            </SelectControl>
          </FormField>

          <FormField
            label="Message"
            htmlFor="contact-message"
            error={errors.message?.message}
            className="lg:col-span-2"
          >
            <CountedTextarea
              {...register("message")}
              id="contact-message"
              max={LIMITS.CONTACT_MESSAGE}
              value={message}
              rows={5}
              placeholder="How can we help?"
              aria-invalid={errors.message ? true : undefined}
              aria-describedby={errors.message ? "contact-message-error" : undefined}
              className={cn(controlClass, "min-h-32 resize-y")}
            />
          </FormField>
        </div>

        {/* Honeypot: hidden from people and assistive tech, bots fill it in. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label htmlFor="contact-website">Website</label>
          <input
            id="contact-website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            {...register("website")}
          />
        </div>

        {serverError ? (
          <p role="alert" className="text-small text-error">
            {serverError}
          </p>
        ) : null}

        <TurnstileField ref={turnstile} onToken={(value) => setValue("turnstileToken", value)} />

        <Button
          type="submit"
          disabled={isSubmitting || !token}
          aria-busy={isSubmitting}
          className="w-full md:w-fit"
        >
          {isSubmitting ? "Sending…" : "Send Message"}
        </Button>
      </form>
    </div>
  );
}
