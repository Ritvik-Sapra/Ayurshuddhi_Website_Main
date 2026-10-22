export const requestsPage = {
  title: "Requests",
  intro:
    "People who asked for a visit. The clinic calls or emails them to agree a time, newest first.",
  nounPlural: "requests",
  groupLabel: "Show requests",
  groups: { open: "Open", confirmed: "Confirmed", closed: "Closed", all: "All" },
  searchLabel: "Search requests",
  searchPlaceholder: "Name, phone, email or reference",
  empty: {
    open: "No open requests. New requests will show up here.",
    confirmed: "No confirmed requests yet. Requests will show up here once a time is agreed.",
    closed: "No closed requests yet. Done and cancelled requests will show up here.",
    all: "No requests yet. New requests will show up here.",
  },
  noMatch: (query: string) =>
    `No requests match “${query}”. Try a different name, phone number, email or reference.`,
  columns: {
    received: "Received",
    patient: "Patient",
    service: "Service",
    preferred: "Preferred time",
    status: "Status",
    reference: "Reference",
  },
  cardLabels: { service: "Service", preferred: "Preferred time", reference: "Reference" },
};

export const requestDetail = {
  back: "All requests",
  referenceLabel: "Reference",
  sections: { patient: "Patient", request: "Request", clinic: "Clinic notes" },
  fields: {
    name: "Name",
    phone: "Phone",
    email: "Email",
    service: "Service",
    date: "Preferred date",
    window: "Preferred time of day",
    type: "Type",
    status: "Status",
    received: "Request received",
    updated: "Last updated",
    note: "Patient's note",
  },
  none: "Not given",
  noNote: "No note",
  noClinicNotes: "No notes from the clinic yet.",
};
