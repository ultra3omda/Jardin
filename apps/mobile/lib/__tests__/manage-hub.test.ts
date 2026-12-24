import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { DOMAIN_ORDER, MANAGE_GROUPS, MANAGE_PAGES, hrefOf } from '@/lib/manage-hub';

const SCREENS = readdirSync(join(__dirname, '../../app/(app)/manage'))
  .map((file) => file.replace(/\.tsx$/, ''))
  .filter((screen) => screen !== 'index' && screen !== '_layout');

describe('the management hub', () => {
  it('leads to every management screen, and to nothing else', () => {
    expect([...MANAGE_PAGES].sort()).toEqual(SCREENS.sort());
  });

  it('shows each page once, under a domain, in the order of the domains', () => {
    expect(MANAGE_GROUPS.map(({ domain }) => domain)).toEqual([...DOMAIN_ORDER]);
    expect(MANAGE_GROUPS.every(({ pages }) => pages.length > 0)).toBe(true);
    expect(MANAGE_GROUPS.flatMap(({ pages }) => pages).sort()).toEqual([...MANAGE_PAGES].sort());
  });

  it('keeps the money together', () => {
    const money = MANAGE_GROUPS.find(({ domain }) => domain === 'finance');

    expect(money?.pages.map(hrefOf)).toEqual([
      '/(app)/manage/finance',
      '/(app)/manage/caisse',
      '/(app)/manage/unpaid',
    ]);
  });
});
