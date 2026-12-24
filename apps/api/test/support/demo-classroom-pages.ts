/** The pages of the classroom: marks and homework in a primary school, the day in both. */
import { TenantType, UserRole } from '@prisma/client';

import { addDays } from '../../prisma/demo/demo-clock';
import {
  all,
  CLASSROOM,
  EVERYBODY,
  LATELY,
  on,
  TEAM,
  THIS_WEEK,
  type DemoPage,
  type Row,
  type Visit,
} from './demo-page';

const { PARENT, SCHOOL_ADMIN, TEACHER } = UserRole;
const { KINDERGARTEN, PRIMARY_SCHOOL } = TenantType;

/** A kindergarten gives no marks, no homework and no punishment. */
export function lessonPages({ clock: { today }, classId }: Visit): DemoPage[] {
  const isDueThisWeek = (rows: Row[]) =>
    rows.some(({ dueDate }) => on(dueDate) > today && on(dueDate) <= addDays(today, THIS_WEEK));
  const pages: DemoPage[] = [
    {
      page: 'notes',
      roles: TEAM,
      path: `evaluations/grid?classId=${classId}`,
      rowsIn: 'evaluations',
    },
    {
      page: 'notes',
      roles: [PARENT],
      path: 'evaluations/my-grades',
      shows: (rows) => all(rows, ({ subjects }) => (subjects as Row[]).length > 0),
    },
    { page: 'evaluations', roles: TEAM, path: 'evaluations' },
    {
      page: 'homework',
      roles: [SCHOOL_ADMIN, TEACHER],
      path: 'homework',
      shows: isDueThisWeek,
    },
    {
      page: 'homework',
      roles: [PARENT],
      path: 'homework/my-children',
      shows: isDueThisWeek,
    },
    {
      page: 'bulletins',
      roles: TEAM,
      path: `bulletins?classId=${classId}`,
      rowsIn: 'pupils',
    },
    {
      page: 'bulletins',
      roles: [PARENT],
      path: 'bulletins/my-children',
      shows: (rows) => all(rows, ({ bulletins }) => (bulletins as Row[]).length > 0),
    },
    { page: 'discipline', roles: CLASSROOM, path: 'discipline' },
  ];
  return pages.map((page) => ({ ...page, only: PRIMARY_SCHOOL }));
}

export function classroomPages({ clock: { today }, classId }: Visit): DemoPage[] {
  const hasPastAndNext = (rows: Row[]) =>
    rows.some(({ scheduledAt: at }) => on(at) < today && on(at) >= addDays(today, -LATELY)) &&
    rows.some(({ scheduledAt: at }) => on(at) > today && on(at) <= addDays(today, THIS_WEEK));
  return [
    { page: 'journal', roles: CLASSROOM, only: KINDERGARTEN, path: `journal?date=${today}` },
    { page: 'activities', roles: CLASSROOM, path: 'activities', shows: hasPastAndNext },
    {
      page: 'observations',
      roles: EVERYBODY,
      path: 'observations',
      shows: (rows) => all(rows, ({ observedAt }) => on(observedAt) >= addDays(today, -LATELY)),
    },
    {
      page: 'absences',
      roles: TEAM,
      path: `attendance/sheet?classId=${classId}&date=${today}`,
      rowsIn: 'lines',
      shows: (rows) => all(rows, ({ status }) => status !== null),
    },
    {
      page: 'absences',
      roles: [PARENT],
      path: 'attendance/my-children',
      shows: (rows) => rows.some(({ date }) => date === today),
    },
  ];
}
