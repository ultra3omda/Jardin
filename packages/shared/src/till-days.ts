import { isoDateIn } from './calendar';

/**
 * Whether an open till takes the cash that changed hands on `day`, a `YYYY-MM-DD` of the
 * school. Money of a day before it was opened was in the drawer already when its float was
 * counted, or never was: written now, it would make the count of the evening wrong.
 */
export function takesCashOf(day: string, openedAt: Date | string, timeZone: string): boolean {
  return day >= isoDateIn(timeZone, new Date(openedAt));
}
