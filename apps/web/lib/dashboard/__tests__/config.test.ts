import { afterEach, describe, expect, it } from 'vitest';

import { closeSchool } from '@/lib/api/__tests__/fake-school-api';
import { dashboardOf } from '@/lib/dashboard/config';
import { FIGURES } from '@/lib/dashboard/figures';
import { toDoItems } from '@/lib/dashboard/to-do-items';
import { CASES, pagesFor, ROLES, type SchoolRole } from '@/lib/nav/__tests__/pages';

import { anOverview, FULL_DAY } from './an-overview';
import { wordsFor } from './words';

/** Pages that no menu shows: they open from a list. */
const DIRECTION_ONLY = ['/students/new'];

const opensTo = (role: SchoolRole) => (role === 'SCHOOL_ADMIN' ? DIRECTION_ONLY : []);

afterEach(closeSchool);

describe.each(CASES)('the first screen of $role in a $school', ({ role, school }) => {
  const dashboard = dashboardOf(role, school);
  const cards = dashboard?.kpis ?? [];
  const actions = dashboard?.actions ?? [];

  it('only leads to pages that are open to them', () => {
    const open = [...pagesFor(role, school), ...opensTo(role)];
    const links = [
      ...cards.flatMap(({ href }) => href ?? []),
      ...actions.map(({ href }) => href),
      ...toDoItems(role, FULL_DAY, wordsFor(school)).map(({ href }) => href),
    ];

    // What follows the page in the address narrows its list.
    expect(links.filter((href) => !open.includes(href.split('?')[0]!))).toEqual([]);
  });

  it('has a figure on every card, at most four of them', () => {
    const words = wordsFor(school);
    const shown = cards.map(({ figure }) => FIGURES[figure](FULL_DAY, words).value);

    expect(shown.length).toBeGreaterThan(1);
    expect(shown.length).toBeLessThanOrEqual(4);
    expect(shown.filter((value) => !value || value.includes('—'))).toEqual([]);
  });

  it('says why when there is nothing to count yet', () => {
    const words = wordsFor(school);
    const empty = cards
      .map(({ figure }) => FIGURES[figure](anOverview(), words))
      .filter(({ value }) => value === null);

    for (const { note } of empty) expect(note).toBeTruthy();
  });

  it('shows no card, no shortcut and no panel twice', () => {
    for (const ids of [
      cards.map(({ figure }) => figure),
      actions.map(({ href }) => href),
      dashboard?.panels ?? [],
    ]) {
      expect(new Set<string>(ids).size).toBe(ids.length);
    }
  });

  it('fills the page: there is always something to read under the figures', () => {
    expect(dashboard?.panels).not.toEqual([]);
  });
});

it.each(ROLES)('speaks to a %s of a nursery in the words of a nursery', (role) => {
  const { kpis, actions } = dashboardOf(role, 'KINDERGARTEN') ?? { kpis: [], actions: [] };
  const words = wordsFor('KINDERGARTEN');
  const said = JSON.stringify([
    kpis.map(({ figure }) => [words.t(`figures.${figure}`), FIGURES[figure](FULL_DAY, words).note]),
    actions.map(({ label }) => words.t(`actions.${label}`)),
  ]);

  expect(said).not.toMatch(/élève|classe|enseignant|note|bulletin|devoir/i);
});

it.each(['SCHOOL_ADMIN', 'TEACHER', 'PARENT'] as const)(
  'gives a %s of a mixed school the figures of a primary school and a way to the journal',
  (role) => {
    const mixed = dashboardOf(role, 'MIXED');

    expect(mixed?.kpis).toEqual(dashboardOf(role, 'PRIMARY_SCHOOL')?.kpis);
    expect(mixed?.actions.map(({ href }) => href)).toContain('/journal');
  },
);

it('has no first screen for the people of the platform: theirs is elsewhere', () => {
  expect(dashboardOf('SUPER_ADMIN', null)).toBeNull();
  expect(dashboardOf('COMMERCIAL', null)).toBeNull();
});
