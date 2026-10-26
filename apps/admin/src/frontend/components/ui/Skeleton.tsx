import { common } from "@/frontend/content/common";

/**
 * A grey placeholder while a slow section streams in. Announced once as "Loading", pulses only
 * when the visitor has not asked for reduced motion.
 */
export function SectionSkeleton({ title, blocks = 2 }: { title?: string; blocks?: number }) {
  return (
    <section aria-busy="true" aria-label={title ?? common.loading} className="flex flex-col gap-4">
      {title ? <h2 className="text-lg font-semibold">{title}</h2> : null}
      <p className="sr-only" role="status">
        {common.loading}
      </p>
      <div className="grid grid-cols-2 gap-4">
        {Array.from({ length: blocks }, (_, index) => (
          <div key={index} className="h-24 rounded-card bg-surface motion-safe:animate-pulse" />
        ))}
      </div>
    </section>
  );
}
