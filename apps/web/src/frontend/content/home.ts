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
     * The hero clip on Cloudflare R2. With one clip the player loops it; with two or more it
     * crossfades through them in order. Wide screens only: phones show the poster. TODO(media):
     * clip under 2 MB (see ASSETS.md).
     */
    videoSources: [
      "https://pub-fe7d6537004a4bd49472a6861a9a1224.r2.dev/videos/landing-page-videos/landing-video-2.mp4",
    ] as readonly string[],
    /** A still frame shown until the clip plays, so the fade-in starts from it. TODO(media): re-cut it from landing-video-2 (it is frame 0 of the removed landing-video-1). */
    posterSrc: "/media/home/hero-poster.jpg" as string | undefined,
    /** The same frame cropped to what an upright phone shows (300x534, from hero-poster.jpg), so phones skip the wide image. */
    posterMobileSrc: "/media/home/hero-poster-mobile.jpg",
    posterAlt: "Forested hills around a carved cliff face under a blue sky",
  },
};
