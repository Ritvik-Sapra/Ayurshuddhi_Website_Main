import Image from "next/image";
import { focalPoint } from "@/frontend/lib/sanityImage";
import type { SanityImageData } from "@/shared/post";

type Props = {
  image: SanityImageData | null;
  /** Overrides image.alt (body images carry their alt on the block). */
  alt?: string;
  sizes: string;
  priority?: boolean;
  className?: string;
};

/** next/image through the Sanity CDN loader (next.config.ts), with a blur placeholder and focal point. */
export function SanityImage({ image, alt, sizes, priority, className }: Props) {
  if (!image)
    return <div aria-hidden="true" className={`${className ?? ""} aspect-3/2 bg-accent-soft`} />;
  return (
    <Image
      src={image.src}
      width={image.width}
      height={image.height}
      alt={alt ?? image.alt ?? ""}
      sizes={sizes}
      priority={priority}
      className={className}
      style={{ objectPosition: focalPoint(image.hotspot) }}
      {...(image.lqip ? { placeholder: "blur", blurDataURL: image.lqip } : {})}
    />
  );
}
