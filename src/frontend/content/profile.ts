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
  upcoming: {
    heading: "Upcoming consultations",
    rescheduleLabel: "Reschedule",
    bookLabel: "Book a Consultation",
    // TODO(copy): shown when there are no upcoming bookings
    emptyMessage: "You have no upcoming consultations.",
  },
  past: {
    heading: "Past visits",
    completedLabel: "Completed",
    viewNotesLabel: "View notes",
    // TODO(copy): shown when there are no past visits
    emptyMessage: "Your completed visits will appear here.",
  },
  statusLabels: {
    confirmed: "Confirmed",
    pending: "Pending",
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
  /** Display-ready, e.g. "11:00 AM". */
  time: string;
  location: string;
  status: BookingStatus;
};

export type PastVisit = {
  id: string;
  title: string;
  /** Display-ready, e.g. "12 Sep 2026". */
  date: string;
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
};
