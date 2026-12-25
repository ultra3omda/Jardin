import type { TenantType, UserRole } from '@/lib/auth/types';

/** Which school page is open to whom: shared by the tests of the menu and of the first screen. */

export type SchoolRole = Extract<UserRole, 'SCHOOL_ADMIN' | 'TEACHER' | 'STAFF' | 'PARENT'>;

export const ROLES: SchoolRole[] = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF', 'PARENT'];
export const SCHOOLS: TenantType[] = ['PRIMARY_SCHOOL', 'KINDERGARTEN', 'MIXED'];
const HAS_PUPILS_MARKED: TenantType[] = ['PRIMARY_SCHOOL', 'MIXED'];
const HAS_A_NURSERY: TenantType[] = ['KINDERGARTEN', 'MIXED'];

const DIRECTION: SchoolRole[] = ['SCHOOL_ADMIN'];
const OFFICE: SchoolRole[] = ['SCHOOL_ADMIN', 'STAFF'];
const OFFICE_AND_FAMILIES: SchoolRole[] = [...OFFICE, 'PARENT'];
const CLASSROOM: SchoolRole[] = ['SCHOOL_ADMIN', 'TEACHER'];
const CLASSROOM_AND_FAMILIES: SchoolRole[] = [...CLASSROOM, 'PARENT'];
const TEAM: SchoolRole[] = [...CLASSROOM, 'STAFF'];
/** They have a contract, leave and payslips. */
const EMPLOYEES: SchoolRole[] = ['TEACHER', 'STAFF'];

interface Page {
  /** Those the API answers, and for whom the page has something to show. */
  roles: SchoolRole[];
  schools?: TenantType[];
}

export const PAGES: Record<string, Page> = {
  '/dashboard': { roles: ROLES },
  '/profile': { roles: ROLES },
  '/mon-dossier': { roles: EMPLOYEES },

  '/students': { roles: TEAM },
  '/classes': { roles: TEAM },
  '/schedule': { roles: CLASSROOM_AND_FAMILIES },
  '/enrollments': { roles: DIRECTION },
  '/teachers': { roles: DIRECTION },
  '/parents': { roles: DIRECTION },
  '/classes/promotion': { roles: DIRECTION },

  '/notes': { roles: CLASSROOM_AND_FAMILIES, schools: HAS_PUPILS_MARKED },
  '/evaluations': { roles: CLASSROOM, schools: HAS_PUPILS_MARKED },
  '/bulletins': { roles: ROLES, schools: HAS_PUPILS_MARKED },
  '/homework': { roles: CLASSROOM_AND_FAMILIES, schools: HAS_PUPILS_MARKED },
  '/journal': { roles: CLASSROOM_AND_FAMILIES, schools: HAS_A_NURSERY },
  '/observations': { roles: CLASSROOM_AND_FAMILIES },
  '/activities': { roles: CLASSROOM_AND_FAMILIES },

  '/absences': { roles: ROLES },
  '/discipline': { roles: CLASSROOM_AND_FAMILIES, schools: HAS_PUPILS_MARKED },
  '/canteen': { roles: OFFICE_AND_FAMILIES },
  '/canteen/dishes': { roles: OFFICE },
  '/canteen/reservations': { roles: OFFICE },
  '/canteen/stats': { roles: OFFICE },
  '/transport': { roles: OFFICE_AND_FAMILIES },
  '/health': { roles: OFFICE_AND_FAMILIES },
  '/security': { roles: OFFICE },

  '/billing': { roles: DIRECTION },
  '/billing/subscription': { roles: DIRECTION },
  '/frais/types': { roles: DIRECTION },
  '/frais/affectation': { roles: DIRECTION },
  '/frais/impayes': { roles: DIRECTION },
  '/payments': { roles: ['SCHOOL_ADMIN', 'PARENT'] },
  '/caisse': { roles: OFFICE },
  '/caisse/closures': { roles: OFFICE },
  '/depenses': { roles: OFFICE },
  '/fournisseurs': { roles: OFFICE },
  '/hr': { roles: DIRECTION },

  '/messages': { roles: ROLES },
  '/announcements': { roles: ROLES },
  '/calendar': { roles: ROLES },
  '/appointments': { roles: ROLES },

  '/settings/establishment': { roles: DIRECTION },
  '/settings/subjects': { roles: DIRECTION, schools: HAS_PUPILS_MARKED },
  '/settings/grade-periods': { roles: DIRECTION, schools: HAS_PUPILS_MARKED },
  '/settings/branding': { roles: DIRECTION },
  '/settings/activity': { roles: DIRECTION },
  '/imports': { roles: OFFICE },
};

export function pagesFor(role: SchoolRole, school: TenantType): string[] {
  return Object.entries(PAGES)
    .filter(([, { roles, schools = SCHOOLS }]) => roles.includes(role) && schools.includes(school))
    .map(([href]) => href);
}

export const CASES = ROLES.flatMap((role) => SCHOOLS.map((school) => ({ role, school })));
