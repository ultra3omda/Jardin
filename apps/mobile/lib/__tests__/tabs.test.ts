/**
 * Unit tests for the runtime role→tabs resolver.
 *
 * Pure function — no React or native bridge needed. Verifies each UserRole
 * maps to the correct bottom-tab set and that every set ends with `profile`.
 */

import { getTabsForRole } from '../tabs';

describe('getTabsForRole', () => {
  it('returns admin tabs for SCHOOL_ADMIN', () => {
    expect(getTabsForRole('SCHOOL_ADMIN').map((t) => t.name)).toEqual([
      'dashboard', 'students', 'classes', 'pedagogy', 'messages', 'notifications', 'profile',
    ]);
  });

  it('returns teacher tabs for TEACHER', () => {
    expect(getTabsForRole('TEACHER').map((t) => t.name)).toEqual([
      'dashboard', 'classes', 'life', 'messages', 'notifications', 'profile',
    ]);
  });

  it('returns parent tabs for PARENT', () => {
    expect(getTabsForRole('PARENT').map((t) => t.name)).toEqual([
      'dashboard', 'students', 'life', 'messages', 'notifications', 'profile',
    ]);
  });

  it('returns minimal tabs for STAFF', () => {
    expect(getTabsForRole('STAFF').map((t) => t.name)).toEqual([
      'dashboard', 'messages', 'notifications', 'profile',
    ]);
  });

  it('returns minimal tabs for SUPER_ADMIN (no tenant → no messaging)', () => {
    expect(getTabsForRole('SUPER_ADMIN').map((t) => t.name)).toEqual([
      'dashboard', 'notifications', 'profile',
    ]);
  });

  it('returns platform pipeline tabs for COMMERCIAL (no tenant → no messaging)', () => {
    expect(getTabsForRole('COMMERCIAL').map((t) => t.name)).toEqual([
      'dashboard', 'commercial', 'notifications', 'profile',
    ]);
  });

  it('gives the direction of a nursery the journal in the place of the marks', () => {
    expect(getTabsForRole('SCHOOL_ADMIN', 'KINDERGARTEN').map(({ name }) => name)).toEqual([
      'dashboard', 'students', 'classes', 'life', 'messages', 'notifications', 'profile',
    ]);
  });

  it('leaves the tabs of a school that marks its pupils as they are', () => {
    for (const role of ['SCHOOL_ADMIN', 'TEACHER', 'PARENT', 'STAFF'] as const) {
      expect(getTabsForRole(role, 'PRIMARY_SCHOOL')).toEqual(getTabsForRole(role));
      expect(getTabsForRole(role, 'MIXED')).toEqual(getTabsForRole(role));
    }
  });

  it('speaks of children, sections and journal at the nursery', () => {
    const labels = (role: 'SCHOOL_ADMIN' | 'TEACHER' | 'PARENT') =>
      getTabsForRole(role, 'KINDERGARTEN').slice(1, 4).map(({ label }) => label);

    expect(labels('SCHOOL_ADMIN')).toEqual([
      'shell.tabs.children', 'shell.tabs.sections', 'shell.tabs.journal',
    ]);
    expect(labels('TEACHER')).toEqual([
      'shell.tabs.sections', 'shell.tabs.journal', 'shell.tabs.messages',
    ]);
    expect(labels('PARENT')).toEqual([
      'shell.tabs.child', 'shell.tabs.journal', 'shell.tabs.messages',
    ]);
  });

  it('always ends with the profile tab', () => {
    (['SCHOOL_ADMIN', 'TEACHER', 'PARENT', 'STAFF', 'SUPER_ADMIN', 'COMMERCIAL'] as const).forEach((role) => {
      const tabs = getTabsForRole(role);
      expect(tabs[tabs.length - 1].name).toBe('profile');
    });
  });
});
