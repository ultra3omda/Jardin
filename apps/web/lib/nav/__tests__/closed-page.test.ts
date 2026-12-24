import { describe, expect, it } from 'vitest';

import { closedPage } from '@/lib/nav/closed-page';

import { CASES, PAGES, SCHOOLS } from './pages';

/** They say themselves whose they are, with the way to one's own. */
const SELF_EXPLAINED = ['/hr', '/mon-dossier'];

describe.each(CASES)('for a $role in a $school', ({ role, school }) => {
  const pages = Object.entries(PAGES).map(([href, { roles, schools = SCHOOLS }]) => ({
    href,
    readers: schools.includes(school) ? roles : [],
    closed: closedPage(role, school, `/fr${href}`),
  }));
  const theirs = pages.filter(({ readers }) => readers.includes(role));
  const others = pages.filter(
    ({ href, readers }) => !readers.includes(role) && !SELF_EXPLAINED.includes(href),
  );

  it('opens every page made for them, the ones that their menu leaves out included', () => {
    expect(theirs.filter(({ closed }) => closed).map(({ href }) => href)).toEqual([]);
    expect(theirs.length).toBeGreaterThan(0);
  });

  it('says whose the other pages are', () => {
    const readers = others.map(({ href, closed }) => [
      href,
      closed?.why === 'others' ? closed.readers : [],
    ]);

    expect(readers).toEqual(others.map(({ href, readers: made }) => [href, made]));
  });

  it('says which schools use the pages that nobody opens in this one', () => {
    const unused = others.filter(({ readers }) => readers.length === 0);
    const by = school === 'KINDERGARTEN' ? 'primarySchools' : 'nurseries';

    expect(unused.map(({ closed }) => closed)).toEqual(
      unused.map(() => ({ why: 'otherSchools', by })),
    );
  });
});

describe('for the people of Klasso, who have no school', () => {
  it.each(['SUPER_ADMIN', 'COMMERCIAL'] as const)('a %s has no use for its pages', (role) => {
    const open = Object.keys(PAGES).filter(
      (href) => closedPage(role, null, `/fr${href}`)?.why !== 'noSchool',
    );

    expect(open).toEqual(['/dashboard', '/profile']);
  });

  it('keeps for the administration what a sales agent has no use for', () => {
    expect(closedPage('COMMERCIAL', null, '/fr/commercial/agents')).toEqual({
      why: 'others',
      name: 'agents',
      readers: ['SUPER_ADMIN'],
    });
    expect(closedPage('COMMERCIAL', null, '/fr/commercial/new')).toBeNull();
    expect(closedPage('SUPER_ADMIN', null, '/fr/admin/tenants/t1')).toBeNull();
  });

  it('keeps their pages from the schools', () => {
    expect(closedPage('SCHOOL_ADMIN', 'MIXED', '/ar/commercial')).toEqual({
      why: 'others',
      name: 'organizations',
      readers: ['SUPER_ADMIN', 'COMMERCIAL'],
    });
  });
});

it('follows a page in what it opens, in every language', () => {
  const ofPrimary = ['/fr/evaluations/e1', '/ar/classes/c1/grades', '/en/students/s1/bulletin'];

  for (const address of ofPrimary) {
    expect(closedPage('SCHOOL_ADMIN', 'KINDERGARTEN', address), address).toMatchObject({
      why: 'otherSchools',
    });
    expect(closedPage('SCHOOL_ADMIN', 'PRIMARY_SCHOOL', address), address).toBeNull();
  }
  expect(closedPage('PARENT', 'PRIMARY_SCHOOL', '/es/classes/c1')).toMatchObject({
    why: 'others',
    name: 'classes',
  });
  expect(closedPage('PARENT', 'PRIMARY_SCHOOL', '/es/students/s1/bulletin')).toBeNull();
});

it('leaves open the pages that no menu shows', () => {
  for (const address of ['/fr/notifications', '/fr/children/c1', '/fr/nowhere']) {
    expect(closedPage('TEACHER', 'KINDERGARTEN', address), address).toBeNull();
  }
});

it('closes nothing to somebody whose school is not known yet', () => {
  expect(closedPage('TEACHER', null, '/fr/billing')).toBeNull();
});
