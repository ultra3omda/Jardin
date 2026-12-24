import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { AuthTenant, AuthUser, TenantType, UserRole } from '@/lib/auth/types';
import { getNavForUser } from '@/lib/nav/menu';

type SchoolRole = Extract<UserRole, 'SCHOOL_ADMIN' | 'TEACHER' | 'STAFF' | 'PARENT'>;

const ROLES: SchoolRole[] = ['SCHOOL_ADMIN', 'TEACHER', 'STAFF', 'PARENT'];
const SCHOOLS: TenantType[] = ['PRIMARY_SCHOOL', 'KINDERGARTEN', 'MIXED'];
const HAS_PUPILS_MARKED: TenantType[] = ['PRIMARY_SCHOOL', 'MIXED'];
const HAS_A_NURSERY: TenantType[] = ['KINDERGARTEN', 'MIXED'];

const DIRECTION: SchoolRole[] = ['SCHOOL_ADMIN'];
const OFFICE: SchoolRole[] = ['SCHOOL_ADMIN', 'STAFF'];
const OFFICE_AND_FAMILIES: SchoolRole[] = [...OFFICE, 'PARENT'];
const CLASSROOM: SchoolRole[] = ['SCHOOL_ADMIN', 'TEACHER'];
const CLASSROOM_AND_FAMILIES: SchoolRole[] = [...CLASSROOM, 'PARENT'];
const TEAM: SchoolRole[] = [...CLASSROOM, 'STAFF'];

interface Page {
  /** Those the API answers, and for whom the page has something to show. */
  roles: SchoolRole[];
  schools?: TenantType[];
}

const PAGES: Record<string, Page> = {
  '/dashboard': { roles: ROLES },
  '/profile': { roles: ROLES },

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
  '/imports': { roles: OFFICE },
};

/** Open to these roles, and left out of their menu on purpose. */
const LEFT_OUT: Partial<Record<SchoolRole, string[]>> = {
  // Each school has to say whether its staff may see the till: nothing asks it yet.
  STAFF: ['/caisse', '/caisse/closures', '/depenses', '/fournisseurs'],
};

const CASES = ROLES.flatMap((role) => SCHOOLS.map((school) => ({ role, school })));

function entries(role: SchoolRole, type: TenantType) {
  const user = { id: 'u1', tenantId: 't1', role } as AuthUser;
  return getNavForUser(user, { id: 't1', type } as AuthTenant).flatMap(({ items }) => items);
}

function pagesFor(role: SchoolRole, school: TenantType): string[] {
  return Object.entries(PAGES)
    .filter(([, { roles, schools = SCHOOLS }]) => roles.includes(role) && schools.includes(school))
    .map(([href]) => href);
}

it('knows pages that exist', () => {
  const folder = resolve(__dirname, '../../../app/[locale]/(app)');
  const missing = Object.keys(PAGES).filter((href) => !existsSync(`${folder}${href}/page.tsx`));

  expect(missing).toEqual([]);
});

describe.each(CASES)('the menu of $role in a $school', ({ role, school }) => {
  const shown = entries(role, school).map(({ href }) => href);

  it('only leads to pages that have something for them', () => {
    const open = pagesFor(role, school);

    expect(shown.filter((href) => !open.includes(href))).toEqual([]);
  });

  it('leads to every page made for them', () => {
    const missing = pagesFor(role, school).filter((href) => !shown.includes(href));

    expect(missing).toEqual(LEFT_OUT[role] ?? []);
  });

  it('shows each page once, with its name and its icon', () => {
    const ids = entries(role, school).map(({ id }) => id);

    expect(new Set(shown).size).toBe(shown.length);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { label, icon } of entries(role, school)) {
      expect(label).not.toBe('');
      expect(icon).toBeDefined();
    }
  });
});
