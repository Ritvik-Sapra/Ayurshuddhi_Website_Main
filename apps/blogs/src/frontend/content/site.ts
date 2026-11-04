import { mainSiteUrl, siteUrl } from "@/shared/publicEnv";

// TODO(copy): the blog name, tagline and descriptions below are drafts for the owner to approve.
export const site = {
  name: "AyurShuddhi Journal",
  mainSiteName: "AyurshuddhiWellness",
  tagline: "Notes on Ayurveda, naturopathy and everyday balance",
  description:
    "Articles from the AyurshuddhiWellness clinic in Greater Noida on classical Ayurveda, daily routines, seasonal living and mindful wellbeing.",
  url: siteUrl,
  mainUrl: mainSiteUrl,
  locale: "en_IN",
} as const;
