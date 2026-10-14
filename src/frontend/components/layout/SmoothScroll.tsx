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
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({
      lerp: 0.1,
      duration: 2,
      smoothWheel: true,
      prevent: () => document.querySelector("dialog[open]") !== null,
    });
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
