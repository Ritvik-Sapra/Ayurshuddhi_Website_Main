import { sanityImageUrl } from "./sanityImage";

/** next/image custom loader (next.config.ts `images.loaderFile`). Local files use `unoptimized`. */
export default function sanityImageLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}): string {
  return sanityImageUrl(src, { width, quality });
}
