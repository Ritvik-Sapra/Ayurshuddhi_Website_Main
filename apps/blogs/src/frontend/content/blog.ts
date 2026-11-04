// TODO(copy): all text here is draft copy for the owner to review.
// The disclaimer is health-related legal text: have a lawyer review it (docs/legal-review-checklist.md).
export const blogCopy = {
  home: {
    eyebrow: "The Journal",
    title: "Ayurveda, explained simply",
    intro:
      "Practical reading from our practitioners on daily rhythm, seasonal living and traditional approaches to wellbeing.",
    empty: "New articles are on the way. Please check back soon.",
    readMore: "Read article",
    featured: "Latest article",
  },
  /** "5 min read" */
  readTime: (minutes: number) => `${minutes} min read`,
  post: {
    by: "By",
    publishedOn: "Published",
    updatedOn: "Updated",
    reviewedBy: "Reviewed by",
    backToAll: "All articles",
    contents: "Contents",
    related: "Keep reading",
    aboutAuthor: "About the author",
    disclaimerTitle: "Please note",
    disclaimer:
      "This article is for general information and education only. It is not medical advice and is not a substitute for a consultation with a qualified healthcare professional. Ayurvedic and naturopathic approaches work differently for each person, so please speak to a practitioner before changing your diet, routine or any medication, especially if you are pregnant, nursing or managing a health condition.",
  },
  closingCta: {
    heading: "Ready to start your own routine?",
    text: "Book a consultation and we will help you shape daily habits around your body, your season and your life.",
    button: "Book a consultation",
  },
  callout: { info: "Good to know", caution: "Take care" },
  notFound: {
    title: "We couldn't find that page",
    text: "The article may have moved, or the link may be incorrect.",
    cta: "Back to the journal",
  },
  rss: { title: "AyurShuddhi Journal", linkLabel: "RSS feed" },
} as const;

export const navCopy = {
  skipLink: "Skip to content",
  logoAlt: "Ayurshuddhi Wellness, home",
  mainSite: "Visit main site",
  book: "Book a consultation",
  /** Shown instead of `book` on narrow screens (header only). */
  bookShort: "Book",
  footer: {
    tagline: "Rooted in ancient wisdom. Refined for modern living.",
    exploreLabel: "Explore",
    // Paths on the main site (NEXT_PUBLIC_MAIN_SITE_URL).
    links: [
      { label: "Home", path: "/" },
      { label: "About us", path: "/about" },
      { label: "Services", path: "/services" },
      { label: "Contact", path: "/contact" },
    ],
    rights: "AyurshuddhiWellness. All rights reserved.",
  },
} as const;
