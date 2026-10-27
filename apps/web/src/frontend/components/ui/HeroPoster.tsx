import { getImageProps } from "next/image";

/** Phones held upright get their own, portrait-cropped file; every other screen gets the wide one. */
const PORTRAIT_PHONE = "(max-width: 767px) and (orientation: portrait)";

type HeroPosterProps = {
  /** The wide poster (tablets, desktops, phones turned sideways). */
  src: string;
  /** The same frame cropped to what an upright phone shows (object-cover trims the 16:9 poster to a strip). */
  mobileSrc: string;
  alt: string;
};

/**
 * The home hero's poster, the page's biggest image. Art direction through <picture>, so a phone
 * downloads only the small portrait crop instead of a wide image that object-cover then trims.
 * getImageProps keeps the next/image optimizer (resizing, WebP, long cache); <picture> needs the
 * plain element it returns. Both preloads are media-scoped, so exactly one file is fetched, early.
 */
export function HeroPoster({ src, mobileSrc, alt }: HeroPosterProps) {
  const common = {
    alt,
    fill: true,
    sizes: "100vw",
    quality: 75,
    loading: "eager",
    fetchPriority: "high",
  } as const;
  const { props: wide } = getImageProps({ ...common, src });
  // The crop is shown full-bleed under a scrim and a video that fades over it: a lower quality is not visible.
  const { props: narrow } = getImageProps({ ...common, src: mobileSrc, quality: 60 });
  return (
    <>
      <link
        rel="preload"
        as="image"
        media={PORTRAIT_PHONE}
        imageSrcSet={narrow.srcSet}
        imageSizes="100vw"
        fetchPriority="high"
      />
      <link
        rel="preload"
        as="image"
        media={`not all and ${PORTRAIT_PHONE}`}
        imageSrcSet={wide.srcSet}
        imageSizes="100vw"
        fetchPriority="high"
      />
      <picture>
        <source media={PORTRAIT_PHONE} srcSet={narrow.srcSet} sizes="100vw" />
        {/* The plain <img> is what getImageProps is for: <picture> needs the element itself. */}
        <img {...wide} alt={alt} className="object-cover" />
      </picture>
    </>
  );
}
