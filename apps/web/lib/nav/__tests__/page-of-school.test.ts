import { describe, expect, it } from 'vitest';

import { isForPrimaryOnly } from '@/lib/nav/page-of-school';

import { PAGES, ROLES, SCHOOLS } from './pages';

describe.each(ROLES)('in a nursery, for a %s', (role) => {
  it('sets aside the pages that only a primary school has, and no other', () => {
    const theirs = Object.entries(PAGES).filter(([, { roles }]) => roles.includes(role));
    const ofPrimary = theirs.filter(
      ([, { schools = SCHOOLS }]) => !schools.includes('KINDERGARTEN'),
    );

    const setAside = theirs.filter(([href]) => isForPrimaryOnly(role, `/fr${href}`));

    expect(setAside.map(([href]) => href)).toEqual(ofPrimary.map(([href]) => href));
    expect(ofPrimary.length).toBeGreaterThan(0);
  });
});

it('sets aside what those pages open, in every language', () => {
  const opened = ['/fr/evaluations/e1', '/ar/classes/c1/grades', '/en/students/s1/bulletin'];

  expect(opened.filter((address) => isForPrimaryOnly('SCHOOL_ADMIN', address))).toEqual(opened);
});

it('leaves open the pages that no menu shows, and those of a class or of a child', () => {
  const others = ['/fr/notifications', '/fr/classes/c1', '/fr/students/s1', '/fr/journal/new'];

  expect(others.filter((address) => isForPrimaryOnly('SCHOOL_ADMIN', address))).toEqual([]);
});
