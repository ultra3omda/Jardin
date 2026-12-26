import { dueGroupOf, dueHeadings, nearestFirst } from '../due-groups';

/** A Thursday. */
const TODAY = '2026-10-15';

describe('when a homework is for', () => {
  it.each([
    ['2026-10-14T00:00:00.000Z', 'past'],
    ['2026-10-15T00:00:00.000Z', 'today'],
    ['2026-10-16', 'tomorrow'],
    ['2026-10-17', 'thisWeek'],
    ['2026-10-18', 'thisWeek'],
    ['2026-10-19', 'later'],
    ['2026-11-02', 'later'],
  ])('%s is %s', (dueDate, group) => {
    expect(dueGroupOf(dueDate, TODAY)).toBe(group);
  });

  // The same rule as the site: a family reads the same group on both.
  it('ends the week on Sunday: on a Friday, next Monday is already later', () => {
    expect(dueGroupOf('2026-10-19', '2026-10-16')).toBe('later');
    expect(dueGroupOf('2026-10-18', '2026-10-17')).toBe('tomorrow');
    expect(dueGroupOf('2026-10-19', '2026-10-17')).toBe('later');
    expect(dueGroupOf('2026-10-19', '2026-10-18')).toBe('tomorrow');
  });

  it('is never past on the day it is due, whatever the hour the school sends', () => {
    expect(dueGroupOf('2026-10-15T22:30:00.000Z', TODAY)).toBe('today');
    expect(dueGroupOf('2026-10-15T00:00:00.000Z', TODAY)).toBe('today');
  });
});

describe('the homework of a list', () => {
  const line = (id: string, due: string) => ({ id, due });
  /** As the school sends them: the furthest first. */
  const LINES = [
    line('far', '2026-11-02'),
    line('next-monday', '2026-10-19'),
    line('saturday', '2026-10-17'),
    line('tomorrow', '2026-10-16'),
    line('today-b', '2026-10-15'),
    line('today-a', '2026-10-15'),
    line('yesterday', '2026-10-14'),
    line('long-ago', '2026-10-01'),
  ];
  const dueOf = ({ due }: { due: string }) => due;
  const idOf = ({ id }: { id: string }) => id;

  it('is read nearest first, what is over last, each group in the order it came', () => {
    expect(nearestFirst(LINES, dueOf, TODAY).map(idOf)).toEqual([
      'today-b',
      'today-a',
      'tomorrow',
      'saturday',
      'far',
      'next-monday',
      'yesterday',
      'long-ago',
    ]);
  });

  it('reads the same whatever order the school sends', () => {
    const backwards = [...LINES].reverse();

    expect(nearestFirst(backwards, dueOf, TODAY).map(idOf)).toEqual([
      'today-a',
      'today-b',
      'tomorrow',
      'saturday',
      'next-monday',
      'far',
      'long-ago',
      'yesterday',
    ]);
  });

  it('names each group once, above its first line', () => {
    const ordered = nearestFirst(LINES, dueOf, TODAY);

    expect([...dueHeadings(ordered, idOf, dueOf, TODAY)]).toEqual([
      ['today-b', 'today'],
      ['tomorrow', 'tomorrow'],
      ['saturday', 'thisWeek'],
      ['far', 'later'],
      ['yesterday', 'past'],
    ]);
  });
});
