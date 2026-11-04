import { mainSiteUrl } from "@/shared/publicEnv";

/** A page on the main site: mainSitePath("/book") */
export const mainSitePath = (path: string) => `${mainSiteUrl}${path}`;
