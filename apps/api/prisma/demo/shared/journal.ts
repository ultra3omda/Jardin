/** The day of each child as the journal tells it to the family. */
import { USUAL_MEALS, USUAL_NAPS } from '@ecole-saas/shared';
import type { ChildMood } from '@prisma/client';

import { toDateColumn } from '../../../src/attendance/classroom/calendar-day';
import { instantAt, weekdayOf } from '../demo-clock';
import type { DemoPupil, DemoSchool } from '../demo-school';
import { draw, drawFrom } from '../draw';
import type { RowOf, SchoolRows } from '../school-rows';
import { wasHere } from './presence';

export interface JournalPlan {
  pupils: DemoPupil[];
  /** What each class did on each day of the week, from Monday, by key of class. */
  activities: Record<string, string[]>;
  /** The children of a primary school do not sleep there. */
  hasNap: boolean;
}

const JOURNAL_DAYS = 6;
const WRITTEN_AT = '16:15';

const [ALL_EATEN, HALF_EATEN, A_LITTLE, NOTHING] = USUAL_MEALS;
const MEALS = [ALL_EATEN, ALL_EATEN, ALL_EATEN, HALF_EATEN, HALF_EATEN, A_LITTLE, NOTHING];
const MOODS: ChildMood[] = ['HAPPY', 'HAPPY', 'HAPPY', 'CALM', 'CALM', 'TIRED', 'UPSET'];
const BATHROOM = [
  'Rien à signaler',
  'Rien à signaler',
  'Va aux toilettes sans aide',
  'Un petit accident, affaires de rechange utilisées',
];
const NOTES = [
  'A consolé un camarade qui pleurait.',
  'Pensez à rapporter des affaires de rechange.',
  'A raconté une histoire à tout le groupe.',
  'Petite fatigue en fin de journée.',
  'A aidé à ranger les jeux sans qu’on le demande.',
];
/** The teacher adds a word for one child out of three. */
const WORDS_OUT_OF = 3;

/** Today and the five school days before, for each child who came. */
export function journalRows(school: DemoSchool, plan: JournalPlan): SchoolRows {
  const days = [school.clock.today, ...school.clock.pastDays].slice(0, JOURNAL_DAYS);
  return {
    DailyLogEntry: days.flatMap((day, daysAgo) =>
      plan.pupils
        .filter((pupil) => wasHere(school, pupil, daysAgo))
        .map((pupil) => entryRow(school, plan, pupil, day)),
    ),
  };
}

function entryRow(
  school: DemoSchool,
  { activities, hasNap }: JournalPlan,
  pupil: DemoPupil,
  day: string,
): RowOf<'DailyLogEntry'> {
  const about = `${pupil.key} ${day}`;
  const group = school.classes.find(({ id }) => id === pupil.classId) ?? school.classes[0];
  const ofTheWeek = activities[group.key];
  return {
    id: school.rowId('log', pupil.key, day),
    studentId: pupil.id,
    date: toDateColumn(day),
    meals: drawFrom(`${about} meal`, MEALS),
    nap: hasNap ? drawFrom(`${about} nap`, USUAL_NAPS) : null,
    mood: drawFrom(`${about} mood`, MOODS),
    bathroom: hasNap ? drawFrom(`${about} bathroom`, BATHROOM) : null,
    activitiesNote: ofTheWeek[(weekdayOf(day) - 1) % ofTheWeek.length],
    generalNote:
      draw(`${about} word`, 1, WORDS_OUT_OF) === 1 ? drawFrom(`${about} note`, NOTES) : null,
    authorId: group.teacherId,
    createdAt: day === school.clock.today ? school.clock.now : instantAt(day, WRITTEN_AT),
  };
}
