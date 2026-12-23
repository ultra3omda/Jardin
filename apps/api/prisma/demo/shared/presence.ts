/** Who is at school, today and on the last school days. */
import type { AttendanceStatus } from '@prisma/client';

import { toDateColumn } from '../../../src/attendance/classroom/calendar-day';
import { instantAt } from '../demo-clock';
import type { DemoPupil, DemoSchool } from '../demo-school';
import { draw, drawFrom } from '../draw';
import type { SchoolRows } from '../school-rows';

export interface Presence {
  status: AttendanceStatus;
  notes?: string;
}

const CALLED_AT = '08:20';

/** What happened to the children of the demo parent, so many school days ago. */
const TOLD: Record<number, Presence>[] = [
  {
    3: { status: 'LATE', notes: 'Arrivée à 8 h 20' },
    6: { status: 'EXCUSED', notes: 'Rendez-vous chez le dentiste' },
  },
  { 4: { status: 'ABSENT' } },
];

/** How many children out of a hundred are away, late or excused on an ordinary day. */
const ABSENT = 3;
const LATE = ABSENT + 4;
const EXCUSED = LATE + 4;

const REASONS_TO_BE_LATE = ['Arrivée à 8 h 10', 'Arrivée à 8 h 25', 'Le bus avait du retard'];
const REASONS_TO_BE_AWAY = [
  'Grippe, certificat remis',
  'Rendez-vous chez le médecin',
  'Mariage dans la famille',
  'Fièvre, la maman a appelé',
];

/**
 * Whether a child came, `daysAgo` school days before today. It depends on how long ago
 * it was, not on the date: whatever the day, as many children are away.
 */
export function presenceOf(school: DemoSchool, pupil: DemoPupil, daysAgo: number): Presence {
  const demoChild = school.children.indexOf(pupil);
  if (demoChild >= 0) return TOLD[demoChild]?.[daysAgo] ?? { status: 'PRESENT' };

  const about = `${pupil.key}, ${daysAgo} days ago`;
  const luck = draw(about, 1, 100);
  if (luck <= ABSENT) return { status: 'ABSENT' };
  if (luck <= LATE) return { status: 'LATE', notes: drawFrom(about, REASONS_TO_BE_LATE) };
  if (luck <= EXCUSED) return { status: 'EXCUSED', notes: drawFrom(about, REASONS_TO_BE_AWAY) };
  return { status: 'PRESENT' };
}

/** A child who came late was there all the same. */
export function wasHere(school: DemoSchool, pupil: DemoPupil, daysAgo: number): boolean {
  const { status } = presenceOf(school, pupil, daysAgo);
  return status === 'PRESENT' || status === 'LATE';
}

export function registerRows(school: DemoSchool): SchoolRows {
  const { now, today, pastDays } = school.clock;
  return {
    Attendance: [today, ...pastDays].flatMap((day, daysAgo) =>
      school.classes.flatMap(({ id, pupils, teacherId }) =>
        pupils.map((pupil) => ({
          id: school.rowId('reg', pupil.key, day),
          studentId: pupil.id,
          classId: id,
          date: toDateColumn(day),
          ...presenceOf(school, pupil, daysAgo),
          recordedById: teacherId,
          createdAt: day === today ? now : instantAt(day, CALLED_AT),
        })),
      ),
    ),
  };
}
