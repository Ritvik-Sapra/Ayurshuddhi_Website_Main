import { Newsreader, Open_Sans } from "next/font/google";

/** Open Sans is the body face: text, nav, buttons, forms, footer. Two weights keep the payload small. */
export const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-open-sans",
});

/**
 * Newsreader is the only heading face (the only serif): h1 to h4, page and section titles, the
 * wordmark. Variable font with the optical-size axis, so large titles get the fine display cut
 * and small ones the sturdier text cut.
 */
export const newsreader = Newsreader({
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
  variable: "--font-newsreader",
});

/**
 * Newsreader italic, for the home intro wordmark only. Not preloaded: it is fetched when the
 * intro asks for it, so no other page or visit pays for it.
 */
export const newsreaderItalic = Newsreader({
  subsets: ["latin"],
  style: "italic",
  axes: ["opsz"],
  display: "swap",
  preload: false,
  variable: "--font-newsreader-italic",
});
