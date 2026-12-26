'use client';

import { useSchoolClock } from '@/lib/api/school-clock';

const WORKING_DAYS = 5;
const SUNDAY = 7;

/** The days a timetable shows: the working week, and the weekend when something is taught then. */
export function daysOf(lessons: readonly { dayOfWeek: number }[]): number[] {
  const lastDay = Math.max(WORKING_DAYS, ...lessons.map((lesson) => lesson.dayOfWeek));
  return Array.from({ length: lastDay }, (_, index) => index + 1);
}

export interface SchoolNow {
  /** 1 is Monday. */
  dayOfWeek: number;
  /** `HH:mm`, as the hours of a lesson are written. */
  time: string;
}

/** The day of the week and the hour it is at the school, whatever the computer says. */
export function useSchoolNow(): SchoolNow {
  const clock = useSchoolClock();
  const [day = '', time = ''] = clock.toField(new Date().toISOString()).split('T');
  // A calendar day has no time zone: read as it is written.
  const dayOfWeek = new Date(`${day}T00:00:00Z`).getUTCDay() || SUNDAY;
  return { dayOfWeek, time };
}
