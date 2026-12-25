import { FeeRecurrence } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { firstDueDateAfter, type ScheduleTerms, scheduleOf } from './fee-schedule';

const { MONTHLY, ONCE, TERM, YEARLY } = FeeRecurrence;

const schedule = (terms: Partial<ScheduleTerms>) =>
  scheduleOf({
    recurrence: YEARLY,
    amount: 900,
    installments: 3,
    advance: 0,
    firstDueDate: '2027-01-05',
    today: '2026-12-23',
    locale: 'fr',
    ...terms,
  });

const amounts = (terms: Partial<ScheduleTerms>) =>
  schedule(terms).installments.map(({ amount }) => amount);
const days = (terms: Partial<ScheduleTerms>) =>
  schedule(terms).installments.map(({ dueDate }) => dueDate);
const inMillimes = (parts: number[]) =>
  parts.reduce((sum, part) => sum + Math.round(part * 1000), 0);

describe('What a pupil owes for a fee', () => {
  it('counts a monthly fee once a month', () => {
    const canteen = { recurrence: MONTHLY, amount: 80, installments: 10 };

    expect(schedule(canteen).total).toBe(800);
    expect(amounts(canteen)).toEqual(Array(10).fill(80));
  });

  it('counts a quarterly fee once a quarter', () => {
    const transport = { recurrence: TERM, amount: 250.5, installments: 3 };

    expect(schedule(transport).total).toBe(751.5);
    expect(amounts(transport)).toEqual([250.5, 250.5, 250.5]);
  });

  it.each([YEARLY, ONCE])('splits a %s fee, whose amount is the whole of it', (recurrence) => {
    expect(schedule({ recurrence }).total).toBe(900);
    expect(amounts({ recurrence })).toEqual([300, 300, 300]);
  });

  it('puts what does not divide on the first instalment, and loses no millime', () => {
    const parts = amounts({ amount: 100 });

    expect(parts).toEqual([33.334, 33.333, 33.333]);
    expect(inMillimes(parts)).toBe(100_000);
    expect(inMillimes(amounts({ amount: 1234.567, installments: 11 }))).toBe(1_234_567);
  });

  it('asks for nothing when the amount is zero', () => {
    expect(schedule({ amount: 0 })).toEqual({ total: 0, installments: [] });
  });

  it('never asks for an instalment of nothing', () => {
    expect(amounts({ amount: 0.002 })).toEqual([0.002]);
  });
});

describe('The days on which it is due', () => {
  it('follow each other every month, whatever the year', () => {
    expect(days({ firstDueDate: '2026-11-05' })).toEqual([
      '2026-11-05',
      '2026-12-05',
      '2027-01-05',
    ]);
  });

  it('are three months apart for a quarterly fee', () => {
    expect(days({ recurrence: TERM, firstDueDate: '2026-10-05' })).toEqual([
      '2026-10-05',
      '2027-01-05',
      '2027-04-05',
    ]);
  });

  it('stay at the end of the month when a month is shorter', () => {
    expect(days({ firstDueDate: '2028-01-31' })).toEqual([
      '2028-01-31',
      '2028-02-29',
      '2028-03-31',
    ]);
  });

  it.each([
    ['2026-12-23', '2027-01-05'],
    ['2026-12-06', '2027-01-05'],
    ['2026-12-05', '2026-12-05'],
    ['2026-12-01', '2026-12-05'],
  ])('begin, for a fee assigned on %s, on %s', (today, first) => {
    expect(firstDueDateAfter(today)).toBe(first);
  });

  it('never go further than a year', () => {
    expect(() => schedule({ recurrence: TERM, installments: 5 })).toThrowError(
      expect.objectContaining({
        response: expect.objectContaining({ code: 'FEE_SCHEDULE_TOO_LONG' }),
      }),
    );
    expect(schedule({ recurrence: TERM, installments: 4 }).installments).toHaveLength(4);
  });
});

describe('The advance', () => {
  it('is the first instalment, due on the day of the assignment', () => {
    expect(schedule({ advance: 300 })).toEqual({
      total: 900,
      installments: [
        { label: 'Avance', dueDate: '2026-12-23', amount: 300 },
        { label: 'Tranche 1', dueDate: '2027-01-05', amount: 200 },
        { label: 'Tranche 2', dueDate: '2027-02-05', amount: 200 },
        { label: 'Tranche 3', dueDate: '2027-03-05', amount: 200 },
      ],
    });
  });

  it('is taken off the months that follow', () => {
    const canteen = { recurrence: MONTHLY, amount: 80, installments: 10, advance: 100 };

    expect(schedule(canteen).total).toBe(800);
    expect(amounts(canteen)).toEqual([100, ...Array(10).fill(70)]);
  });

  it('may be the whole fee', () => {
    expect(schedule({ advance: 900 }).installments).toEqual([
      { label: 'Avance', dueDate: '2026-12-23', amount: 900 },
    ]);
  });

  it('is refused when it is more than the fee', () => {
    expect(() => schedule({ amount: 90, advance: 100 })).toThrowError(
      expect.objectContaining({
        status: 400,
        response: expect.objectContaining({ code: 'FEE_ADVANCE_EXCEEDS_AMOUNT' }),
      }),
    );
  });
});

describe('What the instalments are called', () => {
  it.each([
    ['fr', 'Avance', 'Tranche 1'],
    ['en', 'Advance', 'Instalment 1'],
    ['es', 'Anticipo', 'Plazo 1'],
    ['ar', 'تسبقة', 'القسط 1'],
  ] as const)('is written in the language of the school (%s)', (locale, advance, first) => {
    const [one, two] = schedule({ advance: 100, locale }).installments;

    expect([one!.label, two!.label]).toEqual([advance, first]);
  });
});

it('refuses a total that no invoice could hold', () => {
  expect(() => schedule({ recurrence: MONTHLY, amount: 9_000_000, installments: 10 })).toThrowError(
    expect.objectContaining({ response: expect.objectContaining({ code: 'FEE_AMOUNT_TOO_HIGH' }) }),
  );
});
