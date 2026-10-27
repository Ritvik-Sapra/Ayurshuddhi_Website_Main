"use client";

import type Lenis from "lenis";
import { useEffect } from "react";

/**
 * Lenis smooth scrolling for the whole site, mounted once in the root layout. Skipped for
 * visitors who prefer reduced motion. Scroll-linked animations read the real scroll position,
 * which Lenis drives, so they follow the smoothed scroll. While a dialog (the menu) is open
 * the page behind it is left alone; areas that scroll on their own carry `data-lenis-prevent`.
 * The library is fetched once the browser is idle, so it is not part of the first-load bundle.
 */
export function SmoothScroll() {
  useEffect(() => {
    let cancelled = false;
    let lenis: Lenis | undefined;
    let frame = 0;

    async function start() {
      try {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const { default: LenisClass } = await import("lenis");
        if (cancelled) return;
        lenis = new LenisClass({
          lerp: 0.1,
          duration: 2,
          smoothWheel: true,
          prevent: () => document.querySelector("dialog[open]") !== null,
        });
      } catch {
        // matchMedia missing or blocked (Lenis reads it too), or the chunk failed to load: keep
        // native scrolling rather than take down the root layout, nav included.
        return;
      }
      const instance = lenis;
      frame = requestAnimationFrame(function raf(time) {
        instance.raf(time);
        frame = requestAnimationFrame(raf);
      });
    }

    const idle =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(() => void start(), { timeout: 2000 })
        : window.setTimeout(() => void start(), 200);
    return () => {
      cancelled = true;
      if (typeof window.requestIdleCallback === "function") window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      cancelAnimationFrame(frame);
      lenis?.destroy();
    };
  }, []);
  return null;
}
