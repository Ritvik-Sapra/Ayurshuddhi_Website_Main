export const site = {
  name: "AyurShuddhi Admin",
  description: "Staff-only panel for AyurShuddhi Wellness.",
  mark: { src: "/ayurshuddhi-mark-green.svg", size: 32 },
  skipLink: "Skip to content",
  userMenu: {
    button: "Account menu",
    signedInAs: "Signed in as",
    signOut: "Sign out",
  },
};

export const errorPage = {
  title: "Something went wrong",
  body: "This page could not load. Nothing has been changed. Please try again in a moment.",
  retry: "Try again",
  reference: (digest: string) => `Reference: ${digest}`,
};

export const notFoundPage = {
  title: "We can't find that page",
  body: "The link may be old, or the booking or message may have been removed.",
  home: "Go to Overview",
};

/** Shown by the admin layout when the guard cannot reach the database or the sign-in service in time. */
export const unavailablePage = {
  title: "The panel can't reach its database right now",
  body: "The database or the sign-in service did not answer in time. Nothing has been changed, and you are still signed in. Please try again in a minute.",
  retry: "Try again",
  reference: (digest: string) => `Reference: ${digest}`,
};
