"use client";

import { useEffect } from "react";

/** Scroll distance (px) below which the chips always stay, and the nudge that counts as a direction change. */
const TOP_ZONE = 120;
const NUDGE = 6;

/**
 * Sets `data-nav-hidden` on <html> while the visitor scrolls down the page, and clears it as soon
 * as they scroll back up (or are near the top). motion.css "Nav chips hide on scroll" does the
 * animation. Renders nothing.
 */
export function NavAutoHide() {
  useEffect(() => {
    const root = document.documentElement;
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      if (y <= TOP_ZONE) root.removeAttribute("data-nav-hidden");
      else if (y - lastY > NUDGE) root.setAttribute("data-nav-hidden", "");
      else if (lastY - y > NUDGE) root.removeAttribute("data-nav-hidden");
      else return;
      lastY = y;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      root.removeAttribute("data-nav-hidden");
    };
  }, []);
  return null;
}
