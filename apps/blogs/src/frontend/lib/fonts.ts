import { Newsreader, Open_Sans } from "next/font/google";

/** Same faces as the main site: Open Sans for text, Newsreader for headings. */
export const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-open-sans",
});

export const newsreader = Newsreader({
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
  variable: "--font-newsreader",
});
