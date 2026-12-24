/**
 * What the pages of the menu read, for the accounts of the demo, and what somebody who
 * opens them must find: at least one row, in the days the page is about. It follows
 * `apps/web/lib/nav/school-menu.ts`.
 */
import { isoDateIn } from '@ecole-saas/shared';
import { TenantType, UserRole } from '@prisma/client';

import { addDays, DEMO_TIME_ZONE, openDay, type DemoClock } from '../../prisma/demo/demo-clock';

export type Row = Record<string, unknown>;

export interface DemoPage {
  page: string;
  roles: UserRole[];
  /** The kind of school that has it; both when it is left out. */
  only?: TenantType;
  path: string;
  /** Where the rows are in the answer: `items` or the answer itself by default. */
  rowsIn?: string;
  shows?: (rows: Row[]) => boolean;
}

export interface Visit {
  clock: DemoClock;
  /** A class of the visitor, or of a child of theirs. */
  classId: string;
  conversationId: string;
}

const { PARENT, SCHOOL_ADMIN, STAFF, TEACHER } = UserRole;
const { KINDERGARTEN, PRIMARY_SCHOOL } = TenantType;
const TEAM = [SCHOOL_ADMIN, TEACHER, STAFF];
const EVERYBODY = [...TEAM, PARENT];
const CLASSROOM = [SCHOOL_ADMIN, TEACHER, PARENT];
const CARE = [SCHOOL_ADMIN, STAFF, PARENT];
const OFFICE = [SCHOOL_ADMIN, STAFF];
const DIRECTION = [SCHOOL_ADMIN];

const LATELY = 15;
const SOON = 21;
const THIS_WEEK = 7;
const NOTICES_AT_LEAST = 6;
/** In the agenda of one teacher: the school has more. */
const FREE_SLOTS_AT_LEAST = 3;
const TILL_LINES_AT_LEAST = 5;

const on = (value: unknown): string => isoDateIn(DEMO_TIME_ZONE, new Date(String(value)));
const all = (rows: Row[], test: (row: Row) => boolean): boolean =>
  rows.length > 0 && rows.every(test);

export function demoPages(visit: Visit): DemoPage[] {
  return [
    ...schoolPages(visit),
    ...learningPages(visit),
    ...carePages(visit),
    ...moneyPages(visit),
    ...talkPages(visit),
  ];
}

function schoolPages({ clock, classId }: Visit): DemoPage[] {
  const isOfThisYear = (rows: Row[]) =>
    all(rows, ({ schoolYear }) => schoolYear === clock.schoolYear);
  return [
    {
      page: 'dashboard',
      roles: EVERYBODY,
      path: 'dashboard/overview',
      rowsIn: 'announcements',
    },
    { page: 'students', roles: EVERYBODY, path: 'students' },
    { page: 'classes/promotion', roles: DIRECTION, path: 'students/directory' },
    { page: 'classes', roles: EVERYBODY, path: 'classes', shows: isOfThisYear },
    { page: 'schedule', roles: EVERYBODY, path: `classes/${classId}`, rowsIn: 'timeSlots' },
    { page: 'schedule', roles: [TEACHER], path: 'classes/my-schedule' },
    { page: 'teachers', roles: DIRECTION, path: 'users/teachers' },
    { page: 'parents', roles: DIRECTION, path: 'users/parents' },
    { page: 'settings/subjects', roles: DIRECTION, only: PRIMARY_SCHOOL, path: 'subjects' },
    {
      page: 'settings/grade-periods',
      roles: DIRECTION,
      only: PRIMARY_SCHOOL,
      path: 'grade-periods',
      shows: isOfThisYear,
    },
    { page: 'hr', roles: TEAM, path: 'hr/contracts' },
    { page: 'hr', roles: TEAM, path: 'hr/payslips' },
    {
      page: 'hr',
      roles: DIRECTION,
      path: 'hr/leaves',
      shows: (rows) => rows.some(({ status }) => status === 'PENDING'),
    },
  ];
}

function learningPages({ clock: { today }, classId }: Visit): DemoPage[] {
  const isDueThisWeek = (rows: Row[]) =>
    rows.some(({ dueDate }) => on(dueDate) > today && on(dueDate) <= addDays(today, THIS_WEEK));
  const hasPastAndNext = (rows: Row[]) =>
    rows.some(({ scheduledAt: at }) => on(at) < today && on(at) >= addDays(today, -LATELY)) &&
    rows.some(({ scheduledAt: at }) => on(at) > today && on(at) <= addDays(today, THIS_WEEK));
  const primary = { only: PRIMARY_SCHOOL };
  return [
    {
      page: 'notes',
      roles: TEAM,
      ...primary,
      path: `evaluations/grid?classId=${classId}`,
      rowsIn: 'evaluations',
    },
    {
      page: 'notes',
      roles: [PARENT],
      ...primary,
      path: 'evaluations/my-grades',
      shows: (rows) => all(rows, ({ subjects }) => (subjects as Row[]).length > 0),
    },
    { page: 'evaluations', roles: TEAM, ...primary, path: 'evaluations' },
    {
      page: 'homework',
      roles: [SCHOOL_ADMIN, TEACHER],
      ...primary,
      path: 'homework',
      shows: isDueThisWeek,
    },
    {
      page: 'homework',
      roles: [PARENT],
      ...primary,
      path: 'homework/my-children',
      shows: isDueThisWeek,
    },
    {
      page: 'bulletins',
      roles: TEAM,
      ...primary,
      path: `bulletins?classId=${classId}`,
      rowsIn: 'pupils',
    },
    {
      page: 'bulletins',
      roles: [PARENT],
      ...primary,
      path: 'bulletins/my-children',
      shows: (rows) => all(rows, ({ bulletins }) => (bulletins as Row[]).length > 0),
    },
    { page: 'discipline', roles: CLASSROOM, ...primary, path: 'discipline' },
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

function carePages({ clock: { today, mealDays } }: Visit): DemoPage[] {
  const [from, to] = [mealDays[0], mealDays[mealDays.length - 1]];
  const nextMeal = openDay(today, 1);
  return [
    {
      page: 'canteen',
      roles: CARE,
      path: `canteen-menus?from=${from}&to=${to}`,
      shows: (rows) => mealDays.every((day) => rows.some(({ date }) => date === day)),
    },
    { page: 'canteen', roles: CARE, path: 'meal-plans' },
    { page: 'canteen/reservations', roles: CARE, path: `canteen/reservations?date=${nextMeal}` },
    { page: 'canteen/dishes', roles: OFFICE, path: 'canteen/dishes' },
    {
      page: 'canteen/stats',
      roles: OFFICE,
      path: `canteen/reservations/stats?from=${from}&to=${to}`,
      rowsIn: 'perDay',
    },
    { page: 'transport', roles: CARE, path: 'bus-routes' },
    { page: 'transport', roles: CARE, path: 'transport-assignments' },
    { page: 'health', roles: CARE, path: 'health-records' },
    { page: 'health', roles: CARE, path: 'infirmary-visits' },
    { page: 'health', roles: CARE, path: 'vaccinations' },
    { page: 'security', roles: OFFICE, path: 'security-incidents' },
    { page: 'security', roles: OFFICE, path: 'visitor-logs' },
    { page: 'security', roles: OFFICE, path: 'safety-drills' },
  ];
}

function moneyPages({ clock: { today } }: Visit): DemoPage[] {
  const isLate = ({ status, dueDate }: Row) => status === 'OVERDUE' && on(dueDate) < today;
  const isToCome = ({ status, dueDate }: Row) => status === 'PENDING' && on(dueDate) > today;
  return [
    {
      page: 'billing',
      roles: DIRECTION,
      path: 'billing/invoices?status=OVERDUE',
      shows: (rows) => all(rows, isLate),
    },
    {
      page: 'billing',
      roles: DIRECTION,
      path: 'billing/invoices?status=PENDING',
      shows: (rows) => all(rows, isToCome),
    },
    {
      page: 'payments',
      roles: [PARENT],
      path: 'billing/my-invoices',
      shows: (rows) => rows.some(({ status }) => status === 'PAID') && rows.some(isToCome),
    },
    { page: 'frais/types', roles: DIRECTION, path: 'billing/fee-types' },
    {
      page: 'frais/impayes',
      roles: DIRECTION,
      path: 'billing/unpaid',
      shows: (rows) => rows.some(({ overdue }) => overdue === true),
    },
    { page: 'payments', roles: DIRECTION, path: 'payments/plans' },
    {
      page: 'caisse',
      roles: OFFICE,
      path: 'cash-register/current',
      rowsIn: 'movements',
      shows: (rows) => rows.length >= TILL_LINES_AT_LEAST,
    },
    { page: 'caisse/closures', roles: OFFICE, path: 'cash-register/closures' },
    { page: 'depenses', roles: OFFICE, path: 'expenses' },
    { page: 'fournisseurs', roles: OFFICE, path: 'suppliers' },
  ];
}

function talkPages({ clock, conversationId }: Visit): DemoPage[] {
  const { today, schoolYear } = clock;
  const isRecent = (value: unknown) => on(value) >= addDays(today, -LATELY) && on(value) <= today;
  const isSoon = (value: unknown) => on(value) > today && on(value) <= addDays(today, SOON);
  return [
    { page: 'messages', roles: EVERYBODY, path: 'messaging/conversations' },
    { page: 'messages', roles: EVERYBODY, path: 'messaging/contacts' },
    {
      page: 'messages',
      roles: EVERYBODY,
      path: `messaging/conversations/${conversationId}/messages`,
      shows: (rows) => all(rows, ({ createdAt }) => isRecent(createdAt)),
    },
    {
      page: 'announcements',
      roles: EVERYBODY,
      path: 'announcements',
      shows: (rows) => all(rows, ({ publishAt }) => isRecent(publishAt)),
    },
    {
      page: 'calendar',
      roles: EVERYBODY,
      path: `calendar?schoolYear=${schoolYear}`,
      shows: (rows) => rows.some(({ startDate }) => on(startDate) > today),
    },
    { page: 'appointments', roles: EVERYBODY, path: 'appointments/types' },
    {
      page: 'appointments',
      roles: EVERYBODY,
      path: 'appointments/slots',
      shows: (rows) =>
        rows.length >= FREE_SLOTS_AT_LEAST && all(rows, ({ startsAt }) => isSoon(startsAt)),
    },
    { page: 'appointments', roles: TEAM, path: 'appointments' },
    {
      page: 'appointments',
      roles: [PARENT],
      path: 'appointments/mine',
      shows: (rows) => rows.some(({ slot }) => isSoon((slot as Row).startsAt)),
    },
    {
      page: 'notifications',
      roles: EVERYBODY,
      path: 'notifications',
      shows: (rows) =>
        rows.length >= NOTICES_AT_LEAST &&
        rows.some(({ readAt, createdAt }) => readAt === null && isRecent(createdAt)),
    },
  ];
}
