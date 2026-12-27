import { describe, expect, it } from 'vitest';

import { dueGroupOf, inDueGroups } from '../due-groups';

/** A Thursday. */
const TODAY = '2026-10-15';
const due = (dueDate: string) => ({ dueDate: `${dueDate}T00:00:00.000Z` });

describe('When a homework is due, seen from today', () => {
  it.each([
    ['2026-10-14', 'past'],
    ['2026-10-15', 'today'],
    ['2026-10-16', 'tomorrow'],
    ['2026-10-17', 'thisWeek'],
    ['2026-10-18', 'thisWeek'],
    ['2026-10-19', 'later'],
    ['2026-11-02', 'later'],
  ])('%s is %s', (day, group) => {
    expect(dueGroupOf(`${day}T00:00:00.000Z`, TODAY)).toBe(group);
  });

  it('ends the week on Sunday: on a Saturday, Monday is already later', () => {
    expect(dueGroupOf('2026-10-18', '2026-10-17')).toBe('tomorrow');
    expect(dueGroupOf('2026-10-19', '2026-10-17')).toBe('later');
    expect(dueGroupOf('2026-10-19', '2026-10-18')).toBe('tomorrow');
  });

  it('reads the day and not the hour of what the school sends', () => {
    expect(dueGroupOf('2026-10-15T22:30:00.000Z', TODAY)).toBe('today');
  });
});

describe('The homework of a family, by when it is due', () => {
  it('is read nearest first, and what is over last, whatever order the school sends', () => {
    const [far, soon, sunday, tomorrow, today, yesterday, before] = [
      due('2026-10-29'),
      due('2026-10-20'),
      due('2026-10-18'),
      due('2026-10-16'),
      due('2026-10-15'),
      due('2026-10-14'),
      due('2026-10-01'),
    ];

    // The school sends the last due first.
    const sent = [far, soon, sunday, tomorrow, today, yesterday, before];

    expect(inDueGroups(sent, TODAY)).toEqual([
      ['today', [today]],
      ['tomorrow', [tomorrow]],
      ['thisWeek', [sunday]],
      ['later', [far, soon]],
      ['past', [yesterday, before]],
    ]);
  });

  it('has each group once, with its homework in the order they came', () => {
    const [past, older, later, further] = [
      due('2026-10-01'),
      due('2026-09-01'),
      due('2026-10-29'),
      due('2026-11-12'),
    ];

    expect(inDueGroups([later, past, further, older], TODAY)).toEqual([
      ['later', [later, further]],
      ['past', [past, older]],
    ]);
  });

  it('never calls over a homework that is due today', () => {
    const today = { dueDate: `${TODAY}T23:30:00.000Z` };

    expect(inDueGroups([today, due('2026-10-14')], TODAY)).toEqual([
      ['today', [today]],
      ['past', [due('2026-10-14')]],
    ]);
  });

  it('has no group without homework', () => {
    expect(inDueGroups([], TODAY)).toEqual([]);
  });
});
