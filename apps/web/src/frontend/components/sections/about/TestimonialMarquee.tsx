import type { Testimonial } from "@/frontend/content/about";
import { TestimonialCard } from "@/frontend/components/cards/TestimonialCard";

const GROUP = "flex shrink-0 gap-6 pr-6";
// Never wider than 85% of a phone screen, so the next card always peeks in.
const CARD = "w-[min(20rem,85vw)] shrink-0 md:w-86";

/**
 * Figma: Testimonials. The cards drift sideways in one endless loop (motion.css "Testimonial
 * marquee"). The first group is the real list; the other two are aria-hidden copies that make the
 * loop seamless.
 */
export function TestimonialMarquee({ testimonials }: { testimonials: Testimonial[] }) {
  return (
    // Focusable: under reduced motion it is a sideways scroller keyboard users must reach, and
    // focusing it pauses the drift (motion.css).
    <div className="marquee" role="region" aria-label="Client testimonials" tabIndex={0}>
      <div className="marquee-track">
        <ul className={GROUP}>
          {testimonials.map((testimonial) => (
            <li key={testimonial.name} className={CARD}>
              <TestimonialCard testimonial={testimonial} />
            </li>
          ))}
        </ul>
        {[1, 2].map((copy) => (
          <div key={copy} className={GROUP} aria-hidden="true">
            {testimonials.map((testimonial) => (
              <div key={testimonial.name} className={CARD}>
                <TestimonialCard testimonial={testimonial} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
