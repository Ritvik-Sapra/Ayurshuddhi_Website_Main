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
  },
  post: {
    by: "By",
    publishedOn: "Published",
    updatedOn: "Updated",
    reviewedBy: "Reviewed by",
    backToAll: "All articles",
    aboutAuthor: "About the author",
    disclaimerTitle: "Please note",
    disclaimer:
      "This article is for general information and education only. It is not medical advice and is not a substitute for a consultation with a qualified healthcare professional. Ayurvedic and naturopathic approaches work differently for each person, so please speak to a practitioner before changing your diet, routine or any medication, especially if you are pregnant, nursing or managing a health condition.",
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
  homeLabel: "AyurShuddhi Journal home",
  mainSite: "Visit main site",
  book: "Book a consultation",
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
