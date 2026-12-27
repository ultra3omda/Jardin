'use client';

import { addDays, useSchoolClock } from '@/lib/api/school-clock';
import { useFormats } from '@/lib/i18n/use-formats';

/** Days before today that are still named: after a week, « mardi » is another Tuesday. */
const NAMED_DAYS = 6;

/**
 * When the last message of a conversation was written, as short as it can be said: the hour the
 * same day (« 19:40 »), the day of the week for the six days before (« mardi »), the date beyond.
 * All by the clock of the school.
 */
export function useLastTime(): (instant: string) => string {
  const { time, dayOf } = useFormats();
  const clock = useSchoolClock();
  return (instant) => {
    const today = clock.today();
    const day = clock.toField(instant).slice(0, today.length);
    if (day === today) return time(instant);
    const isThisWeek = day < today && day >= addDays(today, -NAMED_DAYS);
    return isThisWeek ? dayOf(instant, { weekday: 'long' }) : dayOf(instant);
  };
}
