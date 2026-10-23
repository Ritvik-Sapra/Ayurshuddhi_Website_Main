import { site } from "@/frontend/content/site";

export const bookPage = {
  eyebrow: "Free online booking",
  title: "Book a consultation",
  // TODO(copy): confirm the wording for members-only booking.
  intro: "Choose a date and time that suits you. Booking is free online with your free account.",
  /** The clinic's number, for changes and days with no times left. */
  clinic: { phone: site.phone, phoneHref: site.phoneHref },
  fields: {
    service: "Service",
    servicePlaceholder: "Choose a service",
    minutes: "minutes",
    date: "Date",
    otherDate: "Other date",
    unavailable: "Unavailable",
    slots: "Time (IST)",
    /** The signed-in member's details, shown read-only; the server reads them from the profile. */
    member: {
      // TODO(copy): confirm the wording of this block.
      title: "Booking for",
      name: "Name",
      phone: "Mobile number",
      email: "Email",
      edit: "Not right?",
      editLabel: "Update your profile",
      editHref: "/profile",
    },
    notes: {
      label: "Anything we should know",
      placeholder: "For example, a preferred language or help getting to the room",
      note: "Please don't include medical history. The practitioner will go through it with you at the visit.",
    },
    consent: {
      before:
        "I agree that AyurshuddhiWellness may use these details to manage this booking, as described in the ",
      privacyLabel: "Privacy Policy",
      privacyHref: "/privacy-policy",
      after: ".",
    },
  },
  days: {
    loading: "Loading dates…",
  },
  slots: {
    chooseFirst: "Choose a date to see the available times.",
    loading: "Loading available times…",
    /** Announced to screen readers after the count, e.g. "6 times available". */
    available: "times available",
    empty: {
      before: "No times left on this day. Please pick another date, or call us on ",
      after: ".",
    },
    error: "We couldn't load the available times. Please try again.",
    retry: "Try again",
  },
  summary: {
    changes: { before: "To reschedule or cancel, call ", after: "." },
  },
  noServices:
    "Online booking isn't open right now. Please call or message the clinic to book a consultation.",
  submit: "Book consultation",
  submitting: "Booking…",
  errors: {
    invalid: "Please check the highlighted fields.",
    DUPLICATE_SUBMISSION:
      "This form was already used for a different booking. Please check and try again.",
    too_many_upcoming: "You already have 2 upcoming bookings. Please call the clinic to book more.",
    too_many_today:
      "You've made several bookings today. Please call the clinic or try again tomorrow.",
    service_unavailable: "That service can't be booked online right now. Please choose another.",
    // TODO(copy): the sign-in and profile messages below.
    signedOut: "Your session has ended. Please log in to book your consultation.",
    signedOutLabel: "Log in",
    profileIncomplete:
      "Please add your name and mobile number to your profile before you book a consultation.",
    profileIncompleteLabel: "Complete your profile",
    failed: "We couldn't book your consultation. Please try again in a moment.",
    offline: "We couldn't book your consultation. Check your connection and try again.",
    timeout: "This is taking longer than it should. Please try again.",
  },
  confirmation: {
    title: "You're booked",
    referenceLabel: "Reference",
    copy: "Copy",
    copied: "Copied",
    copyLabel: "Copy your reference",
    note: "Please quote your reference when you arrive.",
    calendarLabel: "Add to calendar",
    profileLabel: "See your bookings",
    anotherLabel: "Book another consultation",
  },
  /** The calendar file: no personal data, only what is the same for every patient. */
  calendar: {
    title: "AyurShuddhi consultation",
    location: `${site.name}, ${site.address.line}`,
  },
};

export type BookPageContent = typeof bookPage;
