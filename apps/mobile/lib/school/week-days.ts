import i18n from '@/lib/i18n';

/** Days of the timetable, as the API numbers them: 1 is Monday. */
export const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 7] as const;

export function dayName(dayOfWeek: number): string {
  const day = WEEK_DAYS.find((known) => known === dayOfWeek);
  return day ? i18n.t(`common.days.${day}`) : '';
}
