import type { BookingStatus } from "@ayurshuddhi/shared/memberBookings";

/**
 * How the colour dot of a status badge reads:
 *  - attention: needs someone to act (orange dot)
 *  - upcoming: booked and still to come (green dot)
 *  - closed: finished, cancelled or missed (grey dot)
 */
export type StatusTone = "attention" | "upcoming" | "closed";

/** Plain label and one-line meaning for every `booking_status` value. */
export const statusLabels = {
  pending_payment: {
    label: "Waiting for payment",
    meaning: "The patient chose to pay online and the payment has not come through yet.",
    tone: "attention",
  },
  confirmed: {
    label: "Confirmed",
    meaning: "The visit is booked. Nothing more is needed before the patient arrives.",
    tone: "upcoming",
  },
  completed: {
    label: "Done",
    meaning: "The visit took place.",
    tone: "closed",
  },
  cancelled: {
    label: "Cancelled",
    meaning: "The visit was cancelled and the time is free again.",
    tone: "closed",
  },
  no_show: {
    label: "Didn't come",
    meaning: "The patient did not arrive for the visit.",
    tone: "closed",
  },
} satisfies Record<BookingStatus, { label: string; meaning: string; tone: StatusTone }>;

/** `bookings.payment_mode`. */
export const paymentModes = {
  pay_at_clinic: {
    label: "Pay at the clinic",
    meaning: "The patient pays in person when they arrive.",
  },
  online: {
    label: "Pay online",
    meaning: "The patient pays online when booking.",
  },
} satisfies Record<"pay_at_clinic" | "online", { label: string; meaning: string }>;

/** `bookings.consultation_type`. */
export const consultationTypes = {
  in_person: "At the clinic",
  online_video: "Video call",
} satisfies Record<"in_person" | "online_video", string>;

/**
 * A confirmed visit whose end time has passed without anyone marking it Done or Didn't come.
 * Same wording as the member's profile page on the website ("Awaiting update").
 */
export const awaitingUpdate = {
  label: "Awaiting update",
  meaning: "The visit time has passed, but nobody has marked it Done or Didn't come yet.",
  tone: "attention",
} satisfies { label: string; meaning: string; tone: StatusTone };
