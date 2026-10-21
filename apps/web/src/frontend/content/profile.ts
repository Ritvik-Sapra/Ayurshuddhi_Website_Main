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
    emptyMessage: "You have no upcoming consultations. Book one whenever you're ready.",
    loadError: "We couldn't load your consultations. Please refresh the page to try again.",
  },
  past: {
    heading: "Past visits",
    /** A past booking's state: closed by the clinic, or not yet updated after the visit. */
    statusLabels: {
      completed: "Completed",
      no_show: "Missed",
      confirmed: "Awaiting update",
    },
    viewNotesLabel: "View notes",
    emptyMessage: "Your completed visits will appear here.",
    loadError: "We couldn't load your visits. Please refresh the page to try again.",
  },
  visitNotes: {
    title: "Visit notes",
    detailLabels: {
      date: "Date",
      reference: "Reference",
      time: "Time (IST)",
      status: "Status",
    },
    yourNotesHeading: "Your notes",
    noNotes: "No notes were added to this visit.",
    closeLabel: "Close",
  },
  statusLabels: {
    confirmed: "Confirmed",
    pending: "Pending",
  },
  /** Where every booking takes place: online bookings are paid for and held at the clinic. */
  bookingLocation: "In clinic",
  consent: {
    heading: "Your consent",
    states: {
      active: "You have accepted our current Terms & Conditions and Privacy Policy.",
      withdrawn: "Consent withdrawn. You can't message us through the site until you accept again.",
      outdated:
        "Our Terms & Conditions or Privacy Policy have changed since you accepted them. Please review and accept the new versions to keep messaging us through the site.",
      none: "You haven't accepted our Terms & Conditions and Privacy Policy yet. Accept them to message us through the site.",
    },
    versionLabels: { terms: "Terms", privacy: "Privacy Policy" },
    withdrawLabel: "Withdraw consent",
    withdrawDialog: {
      title: "Withdraw your consent?",
      body: "You'll stay signed in, but you won't be able to message us through the site until you accept again. Your data isn't deleted; to have it deleted, use the request link below.",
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
  /** Start time in clinic time, e.g. "10:30 am". */
  time: string;
  /** "In clinic". */
  location: string;
  status: BookingStatus;
};

/** What the "View notes" dialog shows for a past visit. */
export type VisitDetails = {
  reference: string;
  /** Start time in clinic time, e.g. "10:30 am". */
  time: string;
  /** What the member wrote when booking, or null when they wrote nothing. */
  notes: string | null;
};

export type PastVisit = {
  id: string;
  title: string;
  /** Display-ready, e.g. "12 Sep 2026". */
  date: string;
  /** "Completed", "Missed" or "Awaiting update". */
  statusLabel: string;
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
