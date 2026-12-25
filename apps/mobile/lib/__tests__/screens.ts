import type { TenantType, UserRole } from '@/lib/auth/types';

/** Which screen of the phone is open to whom, for the tests of its menus. */

export type SchoolRole = Extract<UserRole, 'SCHOOL_ADMIN' | 'TEACHER' | 'STAFF' | 'PARENT'>;

const ROLES: SchoolRole[] = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF', 'PARENT'];
const SCHOOLS: TenantType[] = ['PRIMARY_SCHOOL', 'KINDERGARTEN', 'MIXED'];
const HAS_PUPILS_MARKED: TenantType[] = ['PRIMARY_SCHOOL', 'MIXED'];

const DIRECTION: SchoolRole[] = ['SCHOOL_ADMIN'];
const OFFICE: SchoolRole[] = ['SCHOOL_ADMIN', 'STAFF'];
const CLASSROOM: SchoolRole[] = ['SCHOOL_ADMIN', 'TEACHER'];
const TEAM: SchoolRole[] = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF'];
const EMPLOYEES: SchoolRole[] = ['TEACHER', 'STAFF'];
const FAMILIES: SchoolRole[] = ['PARENT'];

interface Screen {
  /** Those the API answers, and for whom the screen has something to show. */
  roles: SchoolRole[];
  schools?: TenantType[];
  /** The screens that lead to it, when no menu does. */
  from?: string[];
}

export const SCREENS: Record<string, Screen> = {
  dashboard: { roles: ROLES },
  notifications: { roles: ROLES },
  profile: { roles: ROLES },
  messages: { roles: ROLES },
  'messages/announcements': { roles: ROLES, from: ['messages'] },

  students: { roles: ROLES },
  classes: { roles: TEAM },
  'classes/schedule': { roles: ['TEACHER'], from: ['classes'] },
  pedagogy: { roles: [...CLASSROOM, 'PARENT'], schools: HAS_PUPILS_MARKED },
  'pedagogy/evaluations': {
    roles: CLASSROOM,
    schools: HAS_PUPILS_MARKED,
    from: ['pedagogy', 'classes'],
  },
  'pedagogy/homework': {
    roles: CLASSROOM,
    schools: HAS_PUPILS_MARKED,
    from: ['pedagogy', 'classes'],
  },
  life: { roles: [...CLASSROOM, 'PARENT'] },

  manage: { roles: TEAM, from: ['dashboard'] },
  'manage/directory': { roles: DIRECTION },
  'manage/classes': { roles: DIRECTION },
  'manage/subjects': { roles: DIRECTION, schools: HAS_PUPILS_MARKED },
  'manage/observations': { roles: CLASSROOM },
  'manage/canteen': { roles: OFFICE },
  'manage/activities': { roles: CLASSROOM },
  'manage/discipline': { roles: CLASSROOM, schools: HAS_PUPILS_MARKED },
  'manage/transport': { roles: OFFICE },
  'manage/health': { roles: OFFICE },
  'manage/security': { roles: OFFICE },
  'manage/finance': { roles: DIRECTION },
  'manage/caisse': { roles: OFFICE },
  'manage/unpaid': { roles: DIRECTION },
  'manage/hr': { roles: DIRECTION },
  'manage/my-file': { roles: EMPLOYEES },
  'manage/appointments': { roles: TEAM },
  'manage/announcements': { roles: TEAM },
  'manage/settings': { roles: DIRECTION },
  'manage/imports': { roles: OFFICE },

  'parent/schedule': { roles: FAMILIES },
  'parent/payments': { roles: FAMILIES },
  'parent/homework': { roles: FAMILIES, schools: HAS_PUPILS_MARKED },
  'parent/observations': { roles: FAMILIES },
  'parent/canteen': { roles: FAMILIES },
  'parent/transport': { roles: FAMILIES },
  'parent/activities': { roles: FAMILIES },
  'parent/appointments': { roles: FAMILIES },
  'parent/calendar': { roles: ROLES },
  'parent/attendance': { roles: FAMILIES },
  'parent/discipline': { roles: FAMILIES, schools: HAS_PUPILS_MARKED },
  'parent/health': { roles: FAMILIES },
};

/** For those who work for the platform: they have no school. */
export const PLATFORM_SCREENS = ['commercial'];

export function screensFor(role: SchoolRole, school: TenantType): string[] {
  return Object.entries(SCREENS)
    .filter(([, { roles, schools = SCHOOLS }]) => roles.includes(role) && schools.includes(school))
    .map(([name]) => name);
}

export const CASES = ROLES.flatMap((role) => SCHOOLS.map((school) => ({ role, school })));
