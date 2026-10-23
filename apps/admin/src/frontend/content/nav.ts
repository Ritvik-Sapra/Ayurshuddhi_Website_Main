export const nav = {
  label: "Sections",
  tabs: [
    { label: "Overview", href: "/", icon: "overview" },
    { label: "Bookings", href: "/bookings", icon: "bookings" },
    { label: "Messages", href: "/messages", icon: "messages" },
    { label: "Analytics", href: "/analytics", icon: "analytics" },
  ] as const,
  /** Planned sections. Kept here but hidden until each one has a route: flip `showSoon`. */
  showSoon: false,
  soon: ["Content", "Patients"],
  soonLabel: "Soon",
};
