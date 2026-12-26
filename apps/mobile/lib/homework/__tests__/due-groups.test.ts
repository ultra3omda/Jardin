import { dueGroupOf, dueHeadings } from '../due-groups';

const TODAY = '2026-10-15';

describe('when a homework is for', () => {
  it.each([
    ['2026-10-14T00:00:00.000Z', 'past'],
    ['2026-10-15T00:00:00.000Z', 'today'],
    ['2026-10-16', 'tomorrow'],
    ['2026-10-17', 'thisWeek'],
    ['2026-10-21', 'thisWeek'],
    ['2026-10-22', 'later'],
    ['2026-11-02', 'later'],
  ])('%s is %s', (dueDate, group) => {
    expect(dueGroupOf(dueDate, TODAY)).toBe(group);
  });

  it('is written above the first line of each group, in the order of the list', () => {
    const lines = [
      { id: 'a', due: '2026-11-02' },
      { id: 'b', due: '2026-10-30' },
      { id: 'c', due: '2026-10-16' },
      { id: 'd', due: '2026-10-10' },
      { id: 'e', due: '2026-10-09' },
    ];

    const headings = dueHeadings(
      lines,
      ({ id }) => id,
      ({ due }) => due,
      TODAY,
    );

    expect([...headings]).toEqual([
      ['a', 'later'],
      ['c', 'tomorrow'],
      ['d', 'past'],
    ]);
  });
});
