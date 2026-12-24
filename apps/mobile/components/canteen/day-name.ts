import { formatDay } from '@/lib/api/school-day';

/** "jeudi 15 octobre": menus and meals are read within days of today, the year says nothing. */
export function dayName(day: string): string {
  return formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' });
}
