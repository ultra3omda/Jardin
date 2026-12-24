import { describe, expect, it } from 'vitest';

import type { FeeRecurrence } from '@/lib/api/fees';

import { proposedSchedule } from '../proposed-schedule';

const proposed = (recurrence: FeeRecurrence, today: string, schoolYear = '2026-2027') =>
  proposedSchedule({ recurrence, schoolYear }, today);

describe('The instalments that are proposed', () => {
  it.each([
    ['the 5th of the month, while it has not passed', '2026-10-05', '2026-10-05', 9],
    ['the 5th of the next month, after it', '2026-10-06', '2026-11-05', 8],
    ['January, when December is over', '2026-12-24', '2027-01-05', 6],
    ['the first month of school, for a year that has not begun', '2026-02-10', '2026-09-05', 10],
    [
      'the same in August, when the year has begun but not the school',
      '2026-08-02',
      '2026-09-05',
      10,
    ],
  ])('begin on %s, and end with the school year', (_, today, firstDueDate, installments) => {
    expect(proposed('MONTHLY', today)).toEqual({ firstDueDate, installments });
  });

  it.each([
    ['2026-09-01', 3],
    ['2026-12-20', 2],
    ['2027-03-20', 1],
  ])('are one per term that is left: on %s, %i', (today, installments) => {
    expect(proposed('TERM', today)).toMatchObject({ installments });
  });

  it('are at least one, once the school year is over', () => {
    expect(proposed('MONTHLY', '2027-06-20')).toEqual({
      firstDueDate: '2027-07-05',
      installments: 1,
    });
    expect(proposed('TERM', '2026-10-01', '2024-2025')).toMatchObject({ installments: 1 });
  });

  it.each(['ONCE', 'YEARLY'] as const)(
    'are a single one for a fee that is due once: %s',
    (each) => {
      expect(proposed(each, '2026-09-01')).toEqual({ firstDueDate: '2026-09-05', installments: 1 });
    },
  );
});
