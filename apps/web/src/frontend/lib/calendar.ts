/** India has no daylight saving: clinic time is always UTC+05:30. */
const IST_OFFSET_MS = 330 * 60_000;

/** "20261027T100000": an instant as clinic wall-clock time, for TZID=Asia/Kolkata. */
const istLocal = (iso: string) =>
  new Date(Date.parse(iso) + IST_OFFSET_MS).toISOString().replace(/[-:]/g, "").slice(0, 15);

/** Escapes the characters iCalendar text values reserve. */
const text = (value: string) => value.replace(/[\;,]/g, "\\$&");

/**
 * An iCalendar file for one booking, in IST. Only the reference, title and clinic address: no
 * name, phone, email or notes, since calendar files get synced and shared.
 */
export function bookingIcs(event: {
  reference: string;
  title: string;
  location: string;
  startsAt: string;
  endsAt: string;
  now?: Date;
}): string {
  const stamp = (event.now ?? new Date()).toISOString().replace(/[-:]/g, "").slice(0, 15);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AyurshuddhiWellness//Booking//EN",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Kolkata",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0530",
    "TZOFFSETTO:+0530",
    "TZNAME:IST",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    `UID:${event.reference}@ayurshuddhiwellness.com`,
    `DTSTAMP:${stamp}Z`,
    `DTSTART;TZID=Asia/Kolkata:${istLocal(event.startsAt)}`,
    `DTEND;TZID=Asia/Kolkata:${istLocal(event.endsAt)}`,
    `SUMMARY:${text(event.title)}`,
    `LOCATION:${text(event.location)}`,
    `DESCRIPTION:${text(`Reference ${event.reference}`)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

/** Saves `content` as a file through a temporary link. */
export function downloadFile(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = Object.assign(document.createElement("a"), { href: url, download: filename });
  link.click();
  // Revoked on the next tick: some browsers start the download only after click() returns.
  setTimeout(() => URL.revokeObjectURL(url));
}
