import { useSyncExternalStore } from "react";

/** The media query list, or null where matchMedia is missing or blocked (some privacy extensions and web views). */
function listFor(query: string) {
  try {
    return typeof window.matchMedia === "function" ? window.matchMedia(query) : null;
  } catch {
    return null;
  }
}

/**
 * Whether a CSS media query matches. The server and the first client render say `false`, so the
 * markup always hydrates cleanly; it updates straight after. Without matchMedia it stays `false`.
 */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = listFor(query);
      list?.addEventListener("change", onChange);
      return () => list?.removeEventListener("change", onChange);
    },
    () => listFor(query)?.matches ?? false,
    () => false,
  );
}
