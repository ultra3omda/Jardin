/** The school year at a glance: holidays, meetings and celebrations. */
import { schoolYearOf } from '@ecole-saas/shared';
import type { CalendarEventType } from '@prisma/client';

import { toDateColumn } from '../../../src/attendance/classroom/calendar-day';
import { addDays, weekdayOf } from '../demo-clock';
import type { DemoSchool } from '../demo-school';
import { PUBLIC_HOLIDAYS } from '../holidays';
import type { SchoolRows } from '../school-rows';

export interface EventPlan {
  key: string;
  title: string;
  type: CalendarEventType;
  from: string;
  /** The same day when it lasts no more. */
  to?: string;
  notes?: string;
}

const SATURDAY = 6;
const DAYS_IN_WEEK = 7;

/** That day or the last Saturday before it: celebrations are held when the parents can come. */
export function saturdayBefore(day: string): string {
  return addDays(day, -((weekdayOf(day) - SATURDAY + DAYS_IN_WEEK) % DAYS_IN_WEEK));
}

export function calendarRows(school: DemoSchool, events: EventPlan[]): SchoolRows {
  return {
    SchoolCalendarEvent: [...closedDays(school), ...events].map(({ key, from, to, ...facts }) => ({
      id: school.rowId('event', key),
      ...facts,
      startDate: toDateColumn(from),
      endDate: toDateColumn(to ?? from),
      schoolYear: schoolYearOf(from),
    })),
  };
}

/**
 * The days off of the year. Whoever opens the demo finds a school at work: a holiday
 * that falls today, or a vacation in the weeks it tells about, is left out.
 */
function closedDays({ clock }: DemoSchool): EventPlan[] {
  const [first, last] = clock.schoolYear.split('-');
  const holidays = PUBLIC_HOLIDAYS.map(({ key, name, on }): EventPlan => {
    const inFirstYear = `${first}-${on}`;
    const isOfTheYear = schoolYearOf(inFirstYear) === clock.schoolYear;
    return { key, title: name, type: 'HOLIDAY', from: isOfTheYear ? inFirstYear : `${last}-${on}` };
  });
  const vacation = (key: string, title: string, from: string, to: string): EventPlan => ({
    key,
    title,
    type: 'VACATION',
    from,
    to,
  });
  const vacations = [
    vacation('winter', 'Vacances d’hiver', `${first}-12-21`, `${last}-01-03`),
    vacation('spring', 'Vacances de printemps', `${last}-03-15`, `${last}-03-28`),
    vacation('summer', 'Vacances d’été', `${last}-07-01`, `${last}-08-31`),
  ];
  const lived = [...clock.pastDays, clock.today, ...clock.nextDays, ...clock.mealDays];
  return [...holidays, ...vacations].filter(
    ({ from, to = from }) => !lived.some((day) => from <= day && day <= to),
  );
}
