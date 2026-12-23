import { describe, expect, it } from 'vitest';

import type { SchoolClass } from './classes';
import { formatDay, groupClasses } from './classroom';

function schoolClass(id: string, schoolYear: string): SchoolClass {
  return { id, name: id, level: 'CP', schoolYear, createdAt: '', updatedAt: '' };
}

const shown = (classes: SchoolClass[], mine: string[] = []) =>
  groupClasses(classes, new Set(mine), '2026-2027').map((group) => [
    group.label,
    group.classes.map((c) => c.id),
  ]);

describe('groupClasses', () => {
  it("puts the teacher's classes first, then the others of this year", () => {
    expect(
      shown([schoolClass('CP-A', '2026-2027'), schoolClass('CP-B', '2026-2027')], ['CP-B']),
    ).toEqual([
      ['Mes classes', ['CP-B']],
      ['Année 2026-2027', ['CP-A']],
    ]);
  });

  it('shows the past years before the one being prepared, whatever the order received', () => {
    const classes = [
      schoolClass('next', '2027-2028'),
      schoolClass('old', '2024-2025'),
      schoolClass('last', '2025-2026'),
    ];

    expect(shown(classes)).toEqual([
      ['Année 2025-2026', ['last']],
      ['Année 2024-2025', ['old']],
      ['Année 2027-2028', ['next']],
    ]);
  });
});

describe('formatDay', () => {
  it('writes the day it is given, wherever the browser is', () => {
    expect(formatDay('2026-10-01')).toBe('01/10/2026');
    expect(formatDay('2026-10-01T00:00:00.000Z')).toBe('01/10/2026');
  });
});
