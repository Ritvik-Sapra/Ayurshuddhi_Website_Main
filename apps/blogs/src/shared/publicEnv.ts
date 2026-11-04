/**
 * NEXT_PUBLIC_* variables only. Each one is read as a literal `process.env.NAME` so Next inlines it.
 * A missing value fails the build instead of producing broken links.
 */
function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing environment variable ${name} (see .env.example).`);
  return value;
}

const origin = (name: string, value: string | undefined) =>
  new URL(required(name, value)).origin;

export const sanityProjectId = required(
  "NEXT_PUBLIC_SANITY_PROJECT_ID",
  process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
);
export const sanityDataset = required(
  "NEXT_PUBLIC_SANITY_DATASET",
  process.env.NEXT_PUBLIC_SANITY_DATASET,
);
export const sanityApiVersion = required(
  "NEXT_PUBLIC_SANITY_API_VERSION",
  process.env.NEXT_PUBLIC_SANITY_API_VERSION,
);
export const mainSiteUrl = origin(
  "NEXT_PUBLIC_MAIN_SITE_URL",
  process.env.NEXT_PUBLIC_MAIN_SITE_URL,
);
export const siteUrl = origin("NEXT_PUBLIC_SITE_URL", process.env.NEXT_PUBLIC_SITE_URL);
