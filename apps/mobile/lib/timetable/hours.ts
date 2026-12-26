import { isoDateIn } from '@ecole-saas/shared';

import { currentLanguage } from '@/lib/i18n';

/** An hour of the timetable (`08:30`) as people read it: « 8 h 30 » in French. */
export function hourText(clock: string): string {
  if (currentLanguage() !== 'fr') return clock;
  const [hours, minutes] = clock.split(':');
  if (!hours || !minutes) return clock;
  return minutes === '00' ? `${Number(hours)} h` : `${Number(hours)} h ${minutes}`;
}

const SUNDAY = 7;

/** The day of the week it is at the school, from 1 (Monday) to 7 (Sunday). */
export function weekdayIn(timeZone: string, at: Date = new Date()): number {
  const day = new Date(`${isoDateIn(timeZone, at)}T00:00:00Z`).getUTCDay();
  return day === 0 ? SUNDAY : day;
}
