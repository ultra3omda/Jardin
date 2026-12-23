import { describe, expect, it } from 'vitest';

import {
  DEFAULT_TIME_ZONE,
  currentPeriod,
  currentSchoolYear,
  dayRangeIn,
  formatDateTimeIn,
  isoDateIn,
  localDateTimeToIso,
  schoolYearFrom,
  schoolYearOf,
} from './calendar';

const PARIS = 'Europe/Paris';

describe('isoDateIn', () => {
  it('gives the calendar day of the school, not the UTC one', () => {
    // 23:30 UTC on the 22nd is already the 23rd in Tunis (UTC+1).
    const lateEvening = new Date('2026-12-22T23:30:00Z');

    expect(isoDateIn(DEFAULT_TIME_ZONE, lateEvening)).toBe('2026-12-23');
    expect(isoDateIn('UTC', lateEvening)).toBe('2026-12-22');
  });

  it('pads the month and the day', () => {
    expect(isoDateIn(DEFAULT_TIME_ZONE, new Date('2027-01-05T10:00:00Z'))).toBe('2027-01-05');
  });
});

describe('schoolYearOf', () => {
  it.each([
    ['2026-09-15', '2026-2027'],
    ['2026-12-31', '2026-2027'],
    ['2027-01-01', '2026-2027'],
    ['2027-06-30', '2026-2027'],
    ['2027-07-31', '2026-2027'],
    ['2027-08-01', '2027-2028'],
  ])('%s belongs to %s', (day, year) => {
    expect(schoolYearOf(day)).toBe(year);
  });

  it('refuses something that is not a calendar date', () => {
    expect(() => schoolYearOf('hier')).toThrow(/YYYY-MM-DD/);
  });
});

describe('currentSchoolYear', () => {
  it('stays on the running year in January', () => {
    expect(currentSchoolYear(DEFAULT_TIME_ZONE, new Date('2027-01-10T08:00:00Z'))).toBe(
      '2026-2027',
    );
  });

  it('changes at midnight in the school time zone', () => {
    expect(currentSchoolYear(DEFAULT_TIME_ZONE, new Date('2027-07-31T22:59:00Z'))).toBe(
      '2026-2027',
    );
    expect(currentSchoolYear(DEFAULT_TIME_ZONE, new Date('2027-07-31T23:00:00Z'))).toBe(
      '2027-2028',
    );
  });
});

describe('schoolYearFrom', () => {
  it('moves by whole years', () => {
    expect(schoolYearFrom('2026-2027', 1)).toBe('2027-2028');
    expect(schoolYearFrom('2026-2027', -1)).toBe('2025-2026');
  });

  it('refuses a malformed year', () => {
    expect(() => schoolYearFrom('2026', 1)).toThrow(/YYYY-YYYY/);
    expect(() => schoolYearFrom('2026-2028', 1)).toThrow(/YYYY-YYYY/);
  });
});

describe('dayRangeIn', () => {
  it('covers the whole local day', () => {
    expect(dayRangeIn(DEFAULT_TIME_ZONE, '2026-12-23')).toEqual({
      start: new Date('2026-12-22T23:00:00.000Z'),
      end: new Date('2026-12-23T23:00:00.000Z'),
    });
  });

  it('follows a change of clock: that day lasts 23 hours in Paris', () => {
    const { start, end } = dayRangeIn(PARIS, '2026-03-29');

    expect((end.getTime() - start.getTime()) / 3_600_000).toBe(23);
  });
});

describe('localDateTimeToIso', () => {
  it('reads a form value as school time', () => {
    expect(localDateTimeToIso('2026-12-23T09:30', DEFAULT_TIME_ZONE)).toBe(
      '2026-12-23T08:30:00.000Z',
    );
  });

  it('accepts seconds', () => {
    expect(localDateTimeToIso('2026-12-23T09:30:15', DEFAULT_TIME_ZONE)).toBe(
      '2026-12-23T08:30:15.000Z',
    );
  });

  it('uses the summer offset where there is one', () => {
    expect(localDateTimeToIso('2026-07-01T09:30', PARIS)).toBe('2026-07-01T07:30:00.000Z');
    expect(localDateTimeToIso('2026-07-01T09:30', DEFAULT_TIME_ZONE)).toBe(
      '2026-07-01T08:30:00.000Z',
    );
  });

  it('refuses a value that is not a local date and time', () => {
    expect(() => localDateTimeToIso('2026-12-23', DEFAULT_TIME_ZONE)).toThrow(/YYYY-MM-DDTHH:mm/);
    expect(() => localDateTimeToIso('2026-12-23T09:30Z', DEFAULT_TIME_ZONE)).toThrow(
      /YYYY-MM-DDTHH:mm/,
    );
  });
});

describe('formatDateTimeIn', () => {
  it('writes the school time whatever the machine time zone', () => {
    const text = formatDateTimeIn(DEFAULT_TIME_ZONE, new Date('2026-12-23T08:30:00Z'), 'fr');

    expect(text).toContain('23/12/2026');
    expect(text).toContain('09:30');
  });
});

describe('currentPeriod', () => {
  const t1 = { id: 't1', startDate: '2026-09-15', endDate: '2026-12-19' };
  const t2 = { id: 't2', startDate: '2027-01-04', endDate: '2027-03-20' };
  const t3 = { id: 't3', startDate: '2027-04-05', endDate: '2027-06-30' };

  it('is the period that contains the day, whatever the order of the list', () => {
    expect(currentPeriod([t3, t1, t2], '2026-11-10')?.id).toBe('t1');
    expect(currentPeriod([t3, t1, t2], '2027-01-04')?.id).toBe('t2');
    expect(currentPeriod([t3, t1, t2], '2027-06-30')?.id).toBe('t3');
  });

  it('is the last one started during the holidays between two periods', () => {
    expect(currentPeriod([t1, t2, t3], '2026-12-25')?.id).toBe('t1');
  });

  it('is the first one before the year has begun', () => {
    expect(currentPeriod([t3, t2, t1], '2026-09-01')?.id).toBe('t1');
  });

  it('accepts full timestamps and dates', () => {
    const period = {
      id: 'x',
      startDate: new Date('2026-09-15T00:00:00Z'),
      endDate: new Date('2026-12-19T00:00:00Z'),
    };

    expect(currentPeriod([period], '2026-12-19')?.id).toBe('x');
  });

  it('is null without any period', () => {
    expect(currentPeriod([], '2026-11-10')).toBeNull();
  });
});
