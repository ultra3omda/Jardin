import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { ScheduleGrid, subjectTints } from '@klasso/ui-mobile';
import { clockTimeIn, useSchoolTimeZone } from '@/lib/api/school-day';
import { hourText, weekdayIn } from '@/lib/timetable/hours';
import { DayLessons, type Lesson } from './day-lessons';
import { DayPills } from './day-pills';

interface WeekTimetableProps {
  lessons: readonly Lesson[];
  /** Under the subject in the grid of the week: the class (a teacher) or the room (a family). */
  secondary: 'class' | 'room';
}

/** From this width on, the whole week fits side by side: a tablet, a browser. */
const WIDE_ENOUGH_FOR_A_WEEK = 720;
const SCHOOL_DAYS = [1, 2, 3, 4, 5];

const byStart = (one: Lesson, other: Lesson) => one.periodStart.localeCompare(other.periodStart);

/** Monday to Friday, and the days of the weekend that have a lesson. */
function daysOf(lessons: readonly Lesson[]): number[] {
  const weekend = [...new Set(lessons.map(({ dayOfWeek }) => dayOfWeek))]
    .filter((day) => !SCHOOL_DAYS.includes(day))
    .sort((one, other) => one - other);
  return [...SCHOOL_DAYS, ...weekend];
}

/** Today when it has a lesson, else the next day that has one: nobody opens on an empty day. */
export function firstDayToRead(
  lessons: readonly Lesson[],
  days: readonly number[],
  today: number,
): number {
  const busy = days.filter((day) => lessons.some(({ dayOfWeek }) => dayOfWeek === day));
  return busy.find((day) => day >= today) ?? busy[0] ?? today;
}

/**
 * A timetable. On a phone, one day at a time, read from top to bottom, with the days to choose
 * from above it; where the week fits, the grid of the week (pages/emploi-du-temps.md).
 */
export function WeekTimetable({ lessons, secondary }: WeekTimetableProps) {
  const timeZone = useSchoolTimeZone();
  const { width } = useWindowDimensions();
  const today = weekdayIn(timeZone);
  const days = daysOf(lessons);
  const [chosen, setChosen] = useState<number | null>(null);
  const shown = chosen ?? firstDayToRead(lessons, days, today);

  if (width >= WIDE_ENOUGH_FOR_A_WEEK) {
    return (
      <ScheduleGrid
        slots={[...lessons]}
        secondary={secondary}
        today={today}
        formatHour={hourText}
      />
    );
  }
  return (
    <View style={{ gap: 16 }}>
      <DayPills days={days} chosen={shown} today={today} onChoose={setChosen} />
      <DayLessons
        lessons={lessons.filter(({ dayOfWeek }) => dayOfWeek === shown).sort(byStart)}
        tints={subjectTints(lessons)}
        now={shown === today ? clockTimeIn(timeZone) : null}
      />
    </View>
  );
}
