import { describe, expect, it } from 'vitest';

import { schoolClock } from '@/lib/api/school-clock';

import { partOfDay } from '../part-of-day';

const inTunis = schoolClock('Africa/Tunis');

describe('the part of the day at the school', () => {
  it.each([
    ['2026-12-27T04:00:00Z', 'morning'],
    ['2026-12-27T10:59:00Z', 'morning'],
    ['2026-12-27T11:00:00Z', 'afternoon'],
    ['2026-12-27T16:59:00Z', 'afternoon'],
    ['2026-12-27T17:00:00Z', 'evening'],
    ['2026-12-27T23:30:00Z', 'evening'],
    ['2026-12-27T03:30:00Z', 'evening'],
  ])('at %s in Tunis, it is %s', (instant, part) => {
    expect(partOfDay(inTunis, new Date(instant))).toBe(part);
  });

  it('is that of the school, whatever the computer says', () => {
    const instant = new Date('2026-12-27T12:00:00Z');
    expect(partOfDay(schoolClock('America/New_York'), instant)).toBe('morning');
    expect(partOfDay(schoolClock('Asia/Tokyo'), instant)).toBe('evening');
  });
});
