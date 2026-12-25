import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { AuthTenant, AuthUser, TenantType } from '@/lib/auth/types';
import { LEFT_OUT } from '@/lib/nav/closed-page';
import { getNavForUser } from '@/lib/nav/menu';

import { CASES, PAGES, SCHOOLS, pagesFor, type SchoolRole } from './pages';

function entries(role: SchoolRole, type: TenantType) {
  const user = { id: 'u1', tenantId: 't1', role } as AuthUser;
  return getNavForUser(user, { id: 't1', type } as AuthTenant).flatMap(({ items }) => items);
}

it('leaves out nothing that every school of theirs has in its menu', () => {
  for (const [role, left] of Object.entries(LEFT_OUT)) {
    const menus = SCHOOLS.map((school) => entries(role as SchoolRole, school));
    const always = left.filter((page) =>
      menus.every((menu) => menu.some(({ href }) => href === page)),
    );

    expect(always, role).toEqual([]);
  }
});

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

  it('leads to every page made for them, but those left out on purpose', () => {
    const missing = pagesFor(role, school).filter((href) => !shown.includes(href));

    expect(missing.filter((href) => !LEFT_OUT[role]?.includes(href))).toEqual([]);
  });

  it('shows each page once', () => {
    const ids = entries(role, school).map(({ id }) => id);

    expect(new Set(shown).size).toBe(shown.length);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
