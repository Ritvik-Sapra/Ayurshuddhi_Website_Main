/**
 * Sanity serves resized, re-encoded images from its own CDN through URL parameters, so the blog
 * needs no image optimizer of its own (and nothing host-specific).
 */
export function sanityImageUrl(
  src: string,
  { width, height, quality = 75 }: { width: number; height?: number; quality?: number },
): string {
  const url = new URL(src);
  url.searchParams.set("w", String(width));
  if (height) {
    url.searchParams.set("h", String(height));
    url.searchParams.set("fit", "crop");
  } else {
    url.searchParams.set("fit", "max");
  }
  url.searchParams.set("q", String(quality));
  url.searchParams.set("auto", "format");
  return url.toString();
}

/** CSS object-position that keeps the editor's focal point in view when an image is cropped. */
export function focalPoint(hotspot?: { x: number; y: number }): string | undefined {
  return hotspot ? `${(hotspot.x * 100).toFixed(1)}% ${(hotspot.y * 100).toFixed(1)}%` : undefined;
}
