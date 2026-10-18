import type { ConsultationType, TimeWindow } from "@ayurshuddhi/shared/schemas/bookingRequest";

export const profilePage = {
  eyebrow: "User Portal",
  welcome: "Welcome back,",
  intro: "Your consultations, treatment plans and details, all in one place.",
  details: {
    heading: "Your details",
    labels: {
      name: "Full Name",
      email: "Email",
      phone: "Phone",
      memberSince: "Member since",
    },
    editLabel: "Edit Details",
    logOutLabel: "Log out",
  },
  edit: {
    title: "Edit your details",
    intro: "Your email is your sign-in, so it can't be changed here.",
    emailLabel: "Email",
    nameLabel: "Full Name",
    namePlaceholder: "Your full name",
    phoneLabel: "Phone",
    phonePlaceholder: "+91 98765 43210",
    saveLabel: "Save changes",
    savingLabel: "Saving…",
    cancelLabel: "Cancel",
    errorMessage: "We couldn't save your details. Please try again.",
  },
  upcoming: {
    heading: "Upcoming consultations",
    rescheduleLabel: "Reschedule",
    bookLabel: "Book a Consultation",
    emptyMessage: "You have no upcoming consultations. Request one whenever you're ready.",
    loadError: "We couldn't load your consultations. Please refresh the page to try again.",
  },
  past: {
    heading: "Past visits",
    completedLabel: "Completed",
    viewNotesLabel: "View notes",
    emptyMessage: "Your completed visits will appear here.",
    loadError: "We couldn't load your visits. Please refresh the page to try again.",
  },
  visitNotes: {
    title: "Visit notes",
    detailLabels: {
      date: "Date",
      reference: "Reference",
      timeOfDay: "Time of day",
      consultation: "Consultation",
    },
    yourNotesHeading: "Your notes",
    noNotes: "No notes were added to this visit.",
    closeLabel: "Close",
  },
  statusLabels: {
    confirmed: "Confirmed",
    pending: "Pending",
  },
  /** How a booking request's time of day and consultation type read on a row. */
  bookingLabels: {
    timeWindows: {
      morning: "Morning",
      afternoon: "Afternoon",
      evening: "Evening",
      any: "Any time",
    } satisfies Record<TimeWindow, string>,
    consultationTypes: {
      in_person: "In clinic",
      online_video: "Online",
    } satisfies Record<ConsultationType, string>,
    /** Used when a request names a service that is no longer listed. */
    fallbackTitle: "Consultation",
  },
  consent: {
    heading: "Your consent",
    states: {
      active: "You have accepted our current Terms & Conditions and Privacy Policy.",
      withdrawn: "Consent withdrawn. You can't book or contact us until you accept again.",
      outdated:
        "Our Terms & Conditions or Privacy Policy have changed since you accepted them. Please review and accept the new versions to keep booking and contacting us.",
      none: "You haven't accepted our Terms & Conditions and Privacy Policy yet. Accept them to book or contact us.",
    },
    versionLabels: { terms: "Terms", privacy: "Privacy Policy" },
    withdrawLabel: "Withdraw consent",
    withdrawDialog: {
      title: "Withdraw your consent?",
      body: "You'll stay signed in, but you won't be able to book or contact us until you accept again. Your data isn't deleted; to have it deleted, use the request link below.",
      confirmLabel: "Withdraw consent",
      cancelLabel: "Keep my consent",
    },
    acceptLabel: "Accept again",
    acceptingLabel: "Saving…",
    historyHeading: "History",
    historyEmpty: "No consent changes recorded yet.",
    historyColumns: { date: "Date", action: "Action", versions: "Versions" },
    actionLabels: { granted: "Accepted", withdrawn: "Withdrawn" },
    errorMessage: "We couldn't record that. Please try again.",
    deletion: {
      label: "Request deletion of my data",
      subject: "Request to delete my data",
      note: "Opens your email app. We'll confirm your identity and reply by email.",
    },
  },
} as const;

export type ProfileCopy = typeof profilePage;

export type BookingStatus = keyof typeof profilePage.statusLabels;

export type UpcomingBooking = {
  id: string;
  title: string;
  /** Display-ready, e.g. "15 Oct 2026". */
  date: string;
  /** The time of day the member asked for, e.g. "Morning"; the clinic confirms the exact time. */
  time: string;
  /** "In clinic" or "Online". */
  location: string;
  status: BookingStatus;
};

/** What the "View notes" dialog shows for a completed visit. */
export type VisitDetails = {
  reference: string;
  timeOfDay: string;
  consultation: string;
  /** What the member wrote in their request, or null when they wrote nothing. */
  notes: string | null;
};

export type PastVisit = {
  id: string;
  title: string;
  /** Display-ready, e.g. "12 Sep 2026". */
  date: string;
  details: VisitDetails;
};

export type ProfileData = {
  name: string;
  email: string;
  phone: string;
  /** https URL of the member's picture (e.g. from Google), or null. */
  avatarUrl: string | null;
  /** Display-ready month and year, e.g. "June 2025". */
  memberSince: string;
  upcoming: readonly UpcomingBooking[];
  past: readonly PastVisit[];
  /** The bookings could not be loaded: show a notice instead of an empty list. */
  bookingsUnavailable: boolean;
};
