"use client";

import Lenis from "lenis";
import { useEffect } from "react";

/**
 * Lenis smooth scrolling for the whole site, mounted once in the root layout. Skipped for
 * visitors who prefer reduced motion. Scroll-linked animations read the real scroll position,
 * which Lenis drives, so they follow the smoothed scroll. While a dialog (the menu) is open
 * the page behind it is left alone; areas that scroll on their own carry `data-lenis-prevent`.
 */
export function SmoothScroll() {
  useEffect(() => {
    let lenis: Lenis;
    try {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      lenis = new Lenis({
        lerp: 0.1,
        duration: 2,
        smoothWheel: true,
        prevent: () => document.querySelector("dialog[open]") !== null,
      });
    } catch {
      // matchMedia missing or blocked (Lenis reads it too): keep native scrolling rather than
      // take down the root layout, nav included.
      return;
    }
    let frame = requestAnimationFrame(function raf(time) {
      lenis.raf(time);
      frame = requestAnimationFrame(raf);
    });
    return () => {
      cancelAnimationFrame(frame);
      lenis.destroy();
    };
  }, []);
  return null;
}
