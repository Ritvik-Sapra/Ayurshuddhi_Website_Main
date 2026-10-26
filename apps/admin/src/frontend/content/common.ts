export const common = {
  loading: "Loading…",
  unnamedPatient: "an unnamed patient",
  unnamed: "No name given",
  helpToggle: "What does this mean?",
  seeAll: "See all",
  call: "Call",
  whatsapp: "WhatsApp",
  emailAction: "Email",
  search: "Search",
  clearSearch: "Clear search",
  searchHint: "Press / to search",
  previous: "Previous",
  next: "Next",
  pageOf: (page: number, pages: number) => `Page ${page} of ${pages}`,
  paginationLabel: "Pages",
  showing: (from: number, to: number, total: number, noun: string) =>
    `Showing ${from}–${to} of ${total} ${noun}`,
};

/** Shown on every admin page while ADMIN_MFA_REQUIRED=0. */
export const mfaOffBanner = "Two-factor sign-in is switched off.";
