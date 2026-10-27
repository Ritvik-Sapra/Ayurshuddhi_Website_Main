"use client";

import { LazyMotion, MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Some embedded web views and older browsers have no IntersectionObserver, which framer-motion's
 * `whileInView` calls unguarded: it throws and the revealed content stays hidden. This stand-in
 * reports every element as in view, so reveals simply play at once.
 */
if (typeof window !== "undefined" && typeof window.IntersectionObserver === "undefined") {
  class InViewEverywhere {
    constructor(private readonly callback: IntersectionObserverCallback) {}
    observe(target: Element) {
      const entry = { target, isIntersecting: true, intersectionRatio: 1 };
      this.callback([entry as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    }
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  window.IntersectionObserver = InViewEverywhere as unknown as typeof IntersectionObserver;
}

/** The animation features load as their own chunk after hydration, not in the first-load bundle. */
const loadFeatures = () => import("@/frontend/lib/motionFeatures").then((module) => module.default);

/**
 * Mounted once in the root layout. `reducedMotion="user"` makes every `m` component skip
 * transform animations (keeping the opacity fade) when the visitor prefers reduced motion;
 * `strict` makes a stray full `motion.*` component throw, so the lazy bundle stays small.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={loadFeatures} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  );
}
