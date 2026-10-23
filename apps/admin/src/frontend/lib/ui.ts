const base =
  "inline-flex min-h-11 items-center justify-center rounded-card px-4 text-base font-semibold transition-colors sm:min-h-9 sm:text-sm";

/** Class names for buttons and links that look like buttons. 44px tall on phones. */
export const buttonClass = {
  primary: `${base} bg-ink text-canvas hover:bg-ink-muted`,
  secondary: `${base} border border-border bg-canvas text-ink hover:bg-surface`,
};
