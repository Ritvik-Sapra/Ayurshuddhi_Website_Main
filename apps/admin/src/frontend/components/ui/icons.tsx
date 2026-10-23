/** Inline SVG icons (24px, drawn with the current text colour). Decorative: always next to a label. */
const props = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export function OverviewIcon() {
  return (
    <svg {...props}>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </svg>
  );
}

export function BookingsIcon() {
  return (
    <svg {...props}>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </svg>
  );
}

export function MessagesIcon() {
  return (
    <svg {...props}>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
      <path d="m4.5 7.5 7.5 6 7.5-6" />
    </svg>
  );
}

export function AnalyticsIcon() {
  return (
    <svg {...props}>
      <path d="M4 20h16M7 20v-7M12 20V5M17 20v-10" />
    </svg>
  );
}

export function InfoIcon() {
  return (
    <svg {...props} width={18} height={18}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.75v.01" />
    </svg>
  );
}

export const navIcons = {
  overview: OverviewIcon,
  bookings: BookingsIcon,
  messages: MessagesIcon,
  analytics: AnalyticsIcon,
};
