import type { Page } from "@playwright/test";
import { addDays, clinicToday } from "@ayurshuddhi/shared/dates";

export const tomorrow = () => addDays(clinicToday(), 1);

/** 9:00 and 9:45 AM IST on `date`. */
export const slotsFor = (date: string) => [
  { starts_at: `${date}T03:30:00Z`, ends_at: `${date}T04:15:00Z` },
  { starts_at: `${date}T04:15:00Z`, ends_at: `${date}T05:00:00Z` },
];

/**
 * Mocks the two availability endpoints /book reads: the next 14 days (today and every `closed`
 * day have no open slot, so tomorrow is the earliest open day) and each day's slots (none on a
 * `closed` day). Returns the dates whose slots were asked for, in order.
 */
export async function mockAvailability(page: Page, closed: string[] = []) {
  const slotRequests: string[] = [];
  await page.route(/\/api\/availability\/days\?/, (route) =>
    route.fulfill({
      json: {
        days: Array.from({ length: 14 }, (_, offset) => {
          const date = addDays(clinicToday(), offset);
          return { date, hasSlots: offset > 0 && !closed.includes(date) };
        }),
      },
    }),
  );
  await page.route(/\/api\/availability\?/, (route) => {
    const date = new URL(route.request().url()).searchParams.get("date") ?? "";
    slotRequests.push(date);
    return route.fulfill({ json: { slots: closed.includes(date) ? [] : slotsFor(date) } });
  });
  return slotRequests;
}
