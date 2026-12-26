/**
 * Unit tests for the runtime role→tabs resolver.
 *
 * Pure functions — no React or native bridge needed. The bar of each role holds five tabs at
 * most (design-system/klasso/pages/navigation.md); what it has no room for is kept beyond it.
 */

import type { TenantType, UserRole } from '@/lib/auth/types';

import { MOST_TABS, beyondTheBar, getTabsForRole, hasTabFor, sectionsOf } from '../tabs';

const ROLES: UserRole[] = ['SCHOOL_ADMIN', 'TEACHER', 'PARENT', 'STAFF', 'SUPER_ADMIN', 'COMMERCIAL'];
const SCHOOLS: TenantType[] = ['PRIMARY_SCHOOL', 'KINDERGARTEN', 'MIXED'];

const namesOf = (role: UserRole) => getTabsForRole(role).map(({ name }) => name);
const labelsOf = (role: UserRole) => getTabsForRole(role).map(({ label }) => label);
const beyond = (role: UserRole, school?: TenantType) =>
  beyondTheBar(role, school).map(({ name }) => name);

describe('getTabsForRole', () => {
  it('gives the direction its pupils, its messages, its bell and « Plus »', () => {
    expect(namesOf('SCHOOL_ADMIN')).toEqual([
      'dashboard', 'students', 'messages', 'notifications', 'manage',
    ]);
  });

  it('gives a teacher the classes, the journal, the messages and « Plus »', () => {
    expect(namesOf('TEACHER')).toEqual(['dashboard', 'classes', 'life', 'messages', 'manage']);
  });

  it('gives a parent the journal, the messages, the bell and the profile', () => {
    expect(namesOf('PARENT')).toEqual(['dashboard', 'life', 'messages', 'notifications', 'profile']);
  });

  it('returns minimal tabs for STAFF', () => {
    expect(namesOf('STAFF')).toEqual(['dashboard', 'messages', 'notifications', 'profile']);
  });

  it('returns minimal tabs for SUPER_ADMIN (no tenant → no messaging)', () => {
    expect(namesOf('SUPER_ADMIN')).toEqual(['dashboard', 'notifications', 'profile']);
  });

  it('returns platform pipeline tabs for COMMERCIAL (no tenant → no messaging)', () => {
    expect(namesOf('COMMERCIAL')).toEqual(['dashboard', 'commercial', 'notifications', 'profile']);
  });

  it.each(ROLES)('never holds more than five tabs, the first screen first: %s', (role) => {
    expect(getTabsForRole(role).length).toBeLessThanOrEqual(MOST_TABS);
    expect(namesOf(role)[0]).toBe('dashboard');
  });

  it.each(ROLES)('shows no tab twice: %s', (role) => {
    expect(new Set(namesOf(role)).size).toBe(namesOf(role).length);
  });

  it('names the day of the children after its journal, and what the bar has no room for « Plus »', () => {
    expect(labelsOf('TEACHER').slice(1)).toEqual([
      'shell.tabs.classes', 'shell.tabs.journal', 'shell.tabs.messages', 'shell.tabs.more',
    ]);
    expect(labelsOf('PARENT')[1]).toBe('shell.tabs.journal');
    expect(labelsOf('SCHOOL_ADMIN')[4]).toBe('shell.tabs.more');
  });

  it('ends with the profile for those whose bar has room for it', () => {
    (['PARENT', 'STAFF', 'SUPER_ADMIN', 'COMMERCIAL'] as const).forEach((role) => {
      expect(namesOf(role).at(-1)).toBe('profile');
    });
  });
});

describe('beyondTheBar', () => {
  it('keeps the roll call, the marks and the profile of the direction', () => {
    expect(beyond('SCHOOL_ADMIN', 'PRIMARY_SCHOOL')).toEqual(['classes', 'pedagogy', 'profile']);
    expect(beyond('SCHOOL_ADMIN', 'MIXED')).toEqual(['classes', 'pedagogy', 'profile']);
  });

  it('gives the direction of a nursery the journal in the place of the marks', () => {
    expect(beyond('SCHOOL_ADMIN', 'KINDERGARTEN')).toEqual(['classes', 'life', 'profile']);
  });

  it('keeps the bell and the profile of a teacher, and the children of a parent', () => {
    expect(beyond('TEACHER', 'PRIMARY_SCHOOL')).toEqual(['notifications', 'profile']);
    expect(beyond('PARENT', 'KINDERGARTEN')).toEqual(['students']);
  });

  it('keeps nothing for those whose bar shows everything', () => {
    (['STAFF', 'SUPER_ADMIN', 'COMMERCIAL'] as const).forEach((role) => {
      expect(beyond(role)).toEqual([]);
    });
  });

  it.each(ROLES)('never repeats what the bar of %s shows', (role) => {
    SCHOOLS.forEach((school) => {
      expect(beyond(role, school).filter((name) => hasTabFor(role, name))).toEqual([]);
    });
  });
});

describe('sectionsOf', () => {
  // What a link may open once signed in: the tabs each role had before the bar was shortened.
  it.each([
    ['SCHOOL_ADMIN', ['classes', 'dashboard', 'messages', 'notifications', 'pedagogy', 'profile', 'students']],
    ['TEACHER', ['classes', 'dashboard', 'life', 'messages', 'notifications', 'profile']],
    ['PARENT', ['dashboard', 'life', 'messages', 'notifications', 'profile', 'students']],
    ['STAFF', ['dashboard', 'messages', 'notifications', 'profile']],
    ['SUPER_ADMIN', ['dashboard', 'notifications', 'profile']],
    ['COMMERCIAL', ['commercial', 'dashboard', 'notifications', 'profile']],
  ] as const)('are the same for %s, whatever its bar shows', (role, sections) => {
    expect(sectionsOf(role).sort()).toEqual([...sections]);
  });
});
