import type { ConsultationType, TimeWindow } from "@ayurshuddhi/shared/schemas/bookingRequest";

export const bookPage = {
  eyebrow: "Appointments",
  title: "Request a consultation",
  intro:
    "Tell us what you'd like and when suits you. This sends a request; the clinic confirms the exact time with you.",
  fields: {
    service: "Service",
    preferredDate: "Preferred date",
    timeWindow: "Time of day",
    consultationType: "Consultation",
    contactName: { label: "Full Name", placeholder: "Your full name" },
    contactPhone: { label: "Mobile number", placeholder: "98765 43210" },
    email: { label: "Email", note: "From your account" },
    notes: { label: "Notes", placeholder: "Anything we should know before we call?" },
  },
  timeWindows: {
    morning: "Morning",
    afternoon: "Afternoon",
    evening: "Evening",
    any: "No preference",
  } satisfies Record<TimeWindow, string>,
  consultationTypes: {
    in_person: "In person",
    online_video: "Online video",
  } satisfies Record<ConsultationType, string>,
  submit: "Send request",
  submitting: "Sending…",
  errors: {
    duplicate_request:
      "You already have an open request for this service on this date. We will contact you about it.",
    too_many_open:
      "You already have 5 requests waiting for the clinic. We will contact you about those first.",
    rate_limited: "You've sent several requests in the last hour. Please try again later.",
    invalid: "Please check the highlighted fields.",
    failed: "We couldn't send your request. Please try again in a moment.",
    offline: "We couldn't send your request. Check your connection and try again.",
    timeout: "This is taking longer than it should. Please try again.",
  },
  confirmation: {
    title: "Request sent",
    referenceLabel: "Your reference",
    notConfirmed: "This is a request, not a confirmed booking.",
    profileLabel: "Go to your profile",
    anotherLabel: "Request another consultation",
  },
};

export type BookPageContent = typeof bookPage;
