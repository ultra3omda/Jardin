import { DEFAULT_TIME_ZONE, formatDateTimeIn } from '@ecole-saas/shared';

const DAY: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };

/** A calendar day (`2019-03-08`) as it is read here: `08/03/2019`. */
export function formatDay(isoDate: string): string {
  // Such a day has no time zone: it must not move with the one of the browser.
  return formatDateTimeIn('UTC', new Date(isoDate.slice(0, 10)), 'fr', DAY);
}

/** The day an event happened, in the time zone of the school. */
export function formatEventDay(instant: string, timeZone: string = DEFAULT_TIME_ZONE): string {
  return formatDateTimeIn(timeZone, new Date(instant), 'fr', DAY);
}
