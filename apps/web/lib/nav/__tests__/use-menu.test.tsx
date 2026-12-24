import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { Locale } from '@/i18n';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import type { AuthTenant, TenantType, UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useMenu } from '@/lib/nav/use-menu';
import { inLocale, LOCALES } from '@/lib/test-utils/in-locale';

import { CASES } from './pages';

/** The menu as somebody reads it; those who work at Klasso have no school. */
function menuOf(role: UserRole, type?: TenantType, locale: Locale = 'fr') {
  signIn(role);
  useAuthStore.setState({ tenant: type ? ({ id: 't1', type } as AuthTenant) : null });
  const { result, unmount } = renderHook(() => useMenu(), {
    wrapper: ({ children }) => inLocale(<>{children}</>, locale),
  });
  const menu = result.current;
  unmount();
  return menu;
}

const pageNames = (menu: ReturnType<typeof menuOf>) =>
  menu.flatMap(({ items }) => items.map(({ label }) => label));

afterEach(closeSchool);

describe('the names of the menu', () => {
  it('are whole words for the platform and for its agents', () => {
    expect(pageNames(menuOf('SUPER_ADMIN'))).toEqual([
      'Tableau de bord',
      'Écoles',
      'Demandes de démo',
      'Invitations',
      'Organisations',
      'Nouvelle organisation',
      'Commerciaux',
      "Journal d'audit",
      'Analytique',
      'Mon profil',
    ]);
    expect(pageNames(menuOf('COMMERCIAL'))).toEqual([
      'Organisations',
      'Nouvelle organisation',
      'Mon profil',
    ]);
  });

  it('are those of a nursery in a nursery', () => {
    const names = pageNames(menuOf('SCHOOL_ADMIN', 'KINDERGARTEN'));

    expect(names).toEqual(expect.arrayContaining(['Enfants', 'Groupes', 'Animateurs']));
    expect(names.join(' ')).not.toMatch(/élève|classe|enseignant/i);
  });

  it('say what a page is for whoever opens it', () => {
    expect(pageNames(menuOf('TEACHER', 'PRIMARY_SCHOOL'))).toEqual(
      expect.arrayContaining(['Saisie des notes', 'Mon emploi du temps']),
    );
    expect(pageNames(menuOf('PARENT', 'PRIMARY_SCHOOL'))).toEqual(
      expect.arrayContaining(['Mes enfants', 'Notes', 'Mes factures']),
    );
    expect(pageNames(menuOf('TEACHER', 'KINDERGARTEN'))).toContain('Ma journée');
  });

  it.each(LOCALES)('exist for everybody in %s, and are all different', (locale) => {
    const menus = [
      menuOf('SUPER_ADMIN', undefined, locale),
      menuOf('COMMERCIAL', undefined, locale),
      ...CASES.map(({ role, school }) => menuOf(role, school, locale)),
    ];

    for (const menu of menus) {
      const names = pageNames(menu);
      expect(names).not.toContain('');
      expect(new Set(names).size).toBe(names.length);
      expect(new Set(menu.map(({ label }) => label)).size).toBe(menu.length);
    }
  });

  it('leave nothing in Latin letters to whoever reads Arabic', () => {
    const menus = [
      menuOf('SUPER_ADMIN', undefined, 'ar'),
      ...CASES.map(({ role, school }) => menuOf(role, school, 'ar')),
    ];
    const names = menus.flatMap((menu) => [...menu.map(({ label }) => label), ...pageNames(menu)]);

    expect(names.filter((name) => /[a-z]/i.test(name))).toEqual([]);
  });

  it('are nobody’s once the session is closed', () => {
    const { result } = renderHook(() => useMenu());
    expect(result.current).toEqual([]);
  });
});
