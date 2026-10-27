import { Cormorant_Garamond, Inter, Open_Sans, Playfair_Display } from "next/font/google";

/** Open Sans is the only typeface (Figma text styles). Two weights keep the payload small. */
export const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-open-sans",
});

/**
 * Playfair Display is used only for the home intro wordmark (HomeIntro.tsx), never site-wide, and
 * only on a visitor's first home view of the session. So it is not preloaded on every page: the
 * intro asks for it once the page has hydrated (HomeIntro waits for it before playing).
 */
export const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
  variable: "--font-playfair",
});

/**
 * Cormorant Garamond and Inter are used only in the home hero (headline, supporting line) and
 * the footer (wordmark, everything else).
 */
export const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-cormorant",
});
export const inter = Inter({
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
  variable: "--font-inter",
});
