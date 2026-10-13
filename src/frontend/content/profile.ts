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
