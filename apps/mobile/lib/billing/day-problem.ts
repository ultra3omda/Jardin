import { isCalendarDay } from '@/lib/api/school-day';
import i18n from '@/lib/i18n';

const WRITTEN_AS_A_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What is wrong with a day somebody typed; nothing when it is one of the calendar. */
export function dayProblem(typed: string): string | undefined {
  if (isCalendarDay(typed)) return undefined;
  return i18n.t(WRITTEN_AS_A_DAY.test(typed) ? 'fields.noSuchDay' : 'fields.writeDate');
}
