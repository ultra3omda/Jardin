import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { AuthTenant, AuthUser, TenantType } from '@/lib/auth/types';
import { getNavForUser } from '@/lib/nav/menu';

import { CASES, PAGES, pagesFor, type SchoolRole } from './pages';

/** Open to these roles, and left out of their menu on purpose. */
const LEFT_OUT: Partial<Record<SchoolRole, string[]>> = {
  // Each school has to say whether its staff may see the till: nothing asks it yet.
  STAFF: ['/caisse', '/caisse/closures', '/depenses', '/fournisseurs'],
};

function entries(role: SchoolRole, type: TenantType) {
  const user = { id: 'u1', tenantId: 't1', role } as AuthUser;
  return getNavForUser(user, { id: 't1', type } as AuthTenant).flatMap(({ items }) => items);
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
