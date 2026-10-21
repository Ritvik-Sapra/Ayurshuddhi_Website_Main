export const bookPage = {
  eyebrow: "Appointments",
  title: "Book a consultation",
  intro:
    "Pick a service and a time that suits you. Booking is free online; you pay at the clinic on the day.",
  fields: {
    service: "Service",
    servicePlaceholder: "Choose a service",
    date: "Date",
    slots: "Time (IST)",
    name: { label: "Full Name", placeholder: "Your full name" },
    phone: { label: "Mobile number", placeholder: "98765 43210" },
    email: {
      label: "Email",
      placeholder: "you@example.com",
      note: "For your confirmation. Use the same email when you create an account to see this booking in your profile.",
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
  price: {
    payableAtClinic: "Payable at the clinic",
  },
  slots: {
    chooseFirst: "Choose a service and date to see the available times.",
    loading: "Loading available times…",
    empty: "No times are free on this day. Please try another date.",
    error: "We couldn't load the available times. Please try again.",
    retry: "Try again",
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
    failed: "We couldn't book your consultation. Please try again in a moment.",
    offline: "We couldn't book your consultation. Check your connection and try again.",
    timeout: "This is taking longer than it should. Please try again.",
  },
  confirmation: {
    title: "You're booked",
    referenceLabel: "Reference",
    serviceLabel: "Service",
    whenLabel: "Date and time (IST)",
    amountLabel: "Payable at the clinic",
    note: "Please quote your reference when you arrive. You pay at the clinic on the day.",
    profileLabel: "See your bookings",
    anotherLabel: "Book another consultation",
  },
};

export type BookPageContent = typeof bookPage;
