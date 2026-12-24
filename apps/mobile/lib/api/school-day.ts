import { DEFAULT_TIME_ZONE, isoDateIn } from '@ecole-saas/shared';

import { useAuthStore } from '@/lib/auth/store';
import i18n, { currentIntlLocale } from '@/lib/i18n';

/** The clock of the school decides what "today" is, not the one of the phone. */
export function useSchoolTimeZone(): string {
  return useAuthStore((s) => s.tenant?.timezone) ?? DEFAULT_TIME_ZONE;
}

/** Midnight, in UTC, of a day (`YYYY-MM-DD`): a day has no hour, hence no time zone. */
function midnightOf(day: string): Date {
  return new Date(`${day.slice(0, 10)}T00:00:00Z`);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The day that comes `count` days later, or earlier when it is negative. */
export function dayAfter(day: string, count = 1): string {
  return new Date(midnightOf(day).getTime() + count * DAY_MS).toISOString().slice(0, 10);
}

/** Whether this text is a day of the calendar: neither half-typed nor a 31 February. */
export function isCalendarDay(text: string): boolean {
  const date = midnightOf(text);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

/** A day as people read it, in the language of the app. */
export function formatDay(
  day: string,
  options: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' },
): string {
  return midnightOf(day).toLocaleDateString(currentIntlLocale(), { ...options, timeZone: 'UTC' });
}

/** A day as a title says it: "jeudi 15 octobre 2026". */
export function formatLongDay(day: string): string {
  return formatDay(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** A moment as people at the school say it: "jeudi 15 octobre 2026 à 14:30". */
export function formatMoment(iso: string, timeZone: string): string {
  const at = new Date(iso);
  return i18n.t('common.momentAt', {
    day: formatLongDay(isoDateIn(timeZone, at)),
    time: clockTimeIn(timeZone, at),
  });
}

/** What the clock of the school shows, as `HH:mm` in every language: it is also what people type. */
export function clockTimeIn(timeZone: string, at: Date = new Date()): string {
  return at.toLocaleTimeString('fr-FR', { timeZone, hour: '2-digit', minute: '2-digit' });
}

const CLOCK_TIME = /^(\d{1,2})\s*(?:h|:)\s*(\d{2})?$/i;

/** The hour someone typed ("14:30", "9h05", "9 h") as `HH:mm`; null when it is not one. */
export function readClockTime(text: string): string | null {
  const [, hours, minutes = '00'] = CLOCK_TIME.exec(text.trim()) ?? [];
  if (!hours || Number(hours) > 23 || Number(minutes) > 59) return null;
  return `${hours.padStart(2, '0')}:${minutes}`;
}
