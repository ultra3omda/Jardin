import { isoDateIn } from '@ecole-saas/shared';

import { clockTimeIn, dayAfter, formatDay } from '@/lib/api/school-day';

const DAYS_OF_A_WEEK = 7;

/**
 * When the last message of a conversation came, as short as it stays clear: the time today, the
 * day of the week for the six days before, the date beyond (pages/messagerie.md).
 */
export function lastTime(instant: string, timeZone: string): string {
  const at = new Date(instant);
  const day = isoDateIn(timeZone, at);
  const today = isoDateIn(timeZone);
  if (day === today) return clockTimeIn(timeZone, at);
  if (day < today && day > dayAfter(today, -DAYS_OF_A_WEEK)) {
    return formatDay(day, { weekday: 'long' });
  }
  return formatDay(day, { day: '2-digit', month: '2-digit' });
}
