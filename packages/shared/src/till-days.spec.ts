import { describe, expect, it } from 'vitest';

import { takesCashOf } from './till-days';

const TUNIS = 'Africa/Tunis';
/** Half past midnight in Tunis: the 7th there, the 6th for the server. */
const OPENED = '2026-10-06T23:30:00.000Z';

describe('The cash that an open till takes', () => {
  it.each([
    ['2026-10-05', false],
    ['2026-10-06', false],
    ['2026-10-07', true],
    ['2026-10-09', true],
  ])('of %s: %s', (day, isTaken) => {
    expect(takesCashOf(day, OPENED, TUNIS)).toBe(isTaken);
    expect(takesCashOf(day, new Date(OPENED), TUNIS)).toBe(isTaken);
  });
});
