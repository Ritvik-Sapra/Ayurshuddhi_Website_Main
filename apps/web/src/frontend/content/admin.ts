import type { BookingStatus } from "@ayurshuddhi/shared/memberBookings";

export const adminPage = {
  title: "Bookings",
  rangeIntro: "Today and the next 14 days. Times are in IST.",
  dayIntro: "Times are in IST.",
  picker: {
    label: "Show one day",
    submit: "Show day",
    reset: "Today and the next 14 days",
  },
  empty: "No bookings in this period.",
  columns: {
    time: "Time",
    service: "Service",
    name: "Patient",
    phone: "Phone",
    email: "Email",
    notes: "Notes",
    status: "Status",
    reference: "Reference",
    actions: "Actions",
  },
  statusLabels: {
    pending_payment: "Awaiting payment",
    confirmed: "Confirmed",
    completed: "Completed",
    no_show: "No-show",
    cancelled: "Cancelled",
  } satisfies Record<BookingStatus, string>,
  actions: {
    completed: "Completed",
    no_show: "No-show",
    cancel: "Cancel…",
    reasonLabel: "Reason (optional)",
    confirmCancel: "Cancel booking",
    saving: "Saving…",
  },
};

export type AdminPageContent = typeof adminPage;
