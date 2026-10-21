import { siteUrl } from "@/shared/publicEnv";

/** "09:00" -> "9:00 AM". */
function clock(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

type Day = "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";

/** One row of opening hours: the label and text shown on /contact, the days and times for JSON-LD. */
function hours(label: string, days: Day[], opens: string, closes: string) {
  return { label, value: `${clock(opens)} – ${clock(closes)}`, days, opens, closes };
}

export const site = {
  name: "AyurshuddhiWellness",
  shortName: "Ayurshuddhi",
  tagline: "Rooted in ancient wisdom. Refined for modern living.",
  description:
    "Classical Ayurveda and naturopathy in Greater Noida: personalised herbal care, Panchakarma detox, pulse diagnosis and daily-rhythm guidance.",
  /** Public origin from NEXT_PUBLIC_SITE_URL (validated in shared/publicEnv.ts). */
  url: siteUrl,
  phone: "+91 8510049114",
  phoneHref: "tel:+918510049114",
  email: "ayurshuddhiwellness@gmail.com",
  address: {
    line: "A-228 Sector 36, Greater Noida, UP 201310",
    street: "A-228 Sector 36",
    locality: "Greater Noida",
    region: "Uttar Pradesh",
    postalCode: "201310",
    country: "IN",
  },
  /** TODO(geo): the clinic's map coordinates (from Google Maps), for the JSON-LD `geo`. */
  geo: undefined as { latitude: number; longitude: number } | undefined,
  hours: [
    hours(
      "Mon–Sat",
      ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
      "09:00",
      "19:00",
    ),
    hours("Sun", ["Sunday"], "10:00", "14:00"),
  ],
  /** TODO(social): the clinic's profile URLs. The footer shows an icon (and the JSON-LD a `sameAs`) for each one set. */
  social: {
    instagram: undefined as string | undefined,
    facebook: undefined as string | undefined,
    linkedin: undefined as string | undefined,
    youtube: undefined as string | undefined,
  },
} as const;
