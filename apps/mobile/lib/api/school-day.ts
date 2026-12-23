import { DEFAULT_TIME_ZONE } from '@ecole-saas/shared';

import { useAuthStore } from '@/lib/auth/store';

/** The clock of the school decides what "today" is, not the one of the phone. */
export function useSchoolTimeZone(): string {
  return useAuthStore((s) => s.tenant?.timezone) ?? DEFAULT_TIME_ZONE;
}

/** Midnight, in UTC, of a day (`YYYY-MM-DD`): a day has no hour, hence no time zone. */
function midnightOf(day: string): Date {
  return new Date(`${day.slice(0, 10)}T00:00:00Z`);
}

/** Whether this text is a day of the calendar: neither half-typed nor a 31 February. */
export function isCalendarDay(text: string): boolean {
  const date = midnightOf(text);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

/** A day as people read it. */
export function formatDay(
  day: string,
  options: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' },
): string {
  return midnightOf(day).toLocaleDateString('fr-FR', { ...options, timeZone: 'UTC' });
}
