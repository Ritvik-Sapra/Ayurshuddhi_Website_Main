/**
 * Home hero copy (Figma: Home).
 *
 * TODO(copy): hero headline variants to A/B test later:
 *   A. "Rooted in ancient wisdom. Refined for modern living."  (current)
 *   B. "Ayurveda that fits your body, not a template."
 *   C. "Root-cause healing, guided by classical Ayurveda."
 */
export const home = {
  headline: "Rooted in ancient wisdom. Refined for modern living.",
  subhead: "Ayurvedic consultations and therapies, booked online.",
  cta: {
    label: "Book Now",
    href: "/book",
  },
  hero: {
    /**
     * The two hero clips on Cloudflare R2, played in the order listed (not shuffled). Mobile gets
     * the same files; TODO(media): lighter mobile versions under 2 MB (see ASSETS.md).
     */
    videoSources: [
      "https://pub-fe7d6537004a4bd49472a6861a9a1224.r2.dev/videos/landing-page-videos/landing-video-1.mp4",
      "https://pub-fe7d6537004a4bd49472a6861a9a1224.r2.dev/videos/landing-page-videos/landing-video-2.mp4",
    ] as readonly string[],
    videoSourcesMobile: [
      "https://pub-fe7d6537004a4bd49472a6861a9a1224.r2.dev/videos/landing-page-videos/landing-video-1.mp4",
      "https://pub-fe7d6537004a4bd49472a6861a9a1224.r2.dev/videos/landing-page-videos/landing-video-2.mp4",
    ] as readonly string[],
    /** Frame 0 of landing-video-1; shown until that clip plays, so the fade-in starts from it. */
    posterSrc: "/media/home/hero-poster.jpg" as string | undefined,
    posterAlt: "Forested hills around a carved cliff face under a blue sky",
  },
};
