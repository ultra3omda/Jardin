import { formatDateTimeIn } from '@ecole-saas/shared';

const DAY_ONLY: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };

/** 23/12/2026, at the school. The phones already installed print this text as it is. */
export function writtenDate(at: Date, timeZone: string): string {
  return formatDateTimeIn(timeZone, at, 'fr', DAY_ONLY);
}
