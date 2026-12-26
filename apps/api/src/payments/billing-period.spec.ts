import { describe, expect, it } from 'vitest';

import { endOfPeriod } from './billing-period';

describe('The end of a period paid for', () => {
  it.each([
    ['MONTHLY', '2026-10-05T09:30:00.000Z', '2026-11-05T09:30:00.000Z'],
    ['MONTHLY', '2026-12-05T09:30:00.000Z', '2027-01-05T09:30:00.000Z'],
    ['MONTHLY', '2027-01-31T09:30:00.000Z', '2027-02-28T09:30:00.000Z'],
    ['YEARLY', '2026-10-05T09:30:00.000Z', '2027-10-05T09:30:00.000Z'],
    ['YEARLY', '2028-02-29T09:30:00.000Z', '2029-02-28T09:30:00.000Z'],
  ] as const)('%s from %s is %s', (interval, start, end) => {
    expect(endOfPeriod(new Date(start), interval).toISOString()).toBe(end);
  });

  it('leaves the day it starts from as it was', () => {
    const start = new Date('2027-01-31T09:30:00.000Z');
    endOfPeriod(start, 'MONTHLY');
    expect(start.toISOString()).toBe('2027-01-31T09:30:00.000Z');
  });
});
