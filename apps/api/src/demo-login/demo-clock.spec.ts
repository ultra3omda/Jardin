import { currentPeriod, schoolYearOf } from '@ecole-saas/shared';
import { describe, expect, it } from 'vitest';

import {
  addDays,
  clockAt,
  demoNow,
  instantAt,
  isSchoolDay,
  lastDueDay,
  monthBefore,
  type DemoClock,
} from '../../prisma/demo/demo-clock';

const clockOn = (day: string): DemoClock => clockAt(new Date(`${day}T10:00:00.000Z`));

/** Every day of two school years, the first of which has a 29 February. */
const EVERY_DAY = Array.from({ length: 731 }, (_, i) => addDays('2027-08-01', i));

describe('The day the demo schools live in', () => {
  it.each([
    ['2026-12-23', '2026-2027', 'Trimestre 1'],
    ['2026-08-31', '2026-2027', 'Trimestre 1'],
    ['2026-09-01', '2026-2027', 'Trimestre 1'],
    ['2026-12-31', '2026-2027', 'Trimestre 1'],
    ['2027-01-02', '2026-2027', 'Trimestre 1'],
    ['2027-01-04', '2026-2027', 'Trimestre 2'],
    ['2027-03-10', '2026-2027', 'Trimestre 2'],
    ['2027-05-20', '2026-2027', 'Trimestre 3'],
    ['2027-07-14', '2026-2027', 'Trimestre 3'],
    ['2027-08-01', '2027-2028', 'Trimestre 1'],
  ])('on %s is in the year %s, in the term %s', (day, schoolYear, term) => {
    const clock = clockOn(day);

    expect(clock.today).toBe(day);
    expect(clock.schoolYear).toBe(schoolYear);
    expect(clock.term.name).toBe(term);
    expect(currentPeriod(clock.terms, day)).toEqual(clock.term);
  });

  it('is the one of Tunis, not the one of the server', () => {
    expect(clockAt(new Date('2026-12-31T23:30:00.000Z')).today).toBe('2027-01-01');
  });

  it('holds three terms in a row, the past ones closed, whatever the day', () => {
    for (const day of EVERY_DAY) {
      const { terms, term } = clockOn(day);
      const running = terms.indexOf(term);

      expect(terms.map(({ name }) => name)).toEqual(['Trimestre 1', 'Trimestre 2', 'Trimestre 3']);
      expect(terms[1].startDate).toBe(addDays(terms[0].endDate, 1));
      expect(terms[2].startDate).toBe(addDays(terms[1].endDate, 1));
      expect(terms.map(({ isClosed }) => isClosed)).toEqual([0, 1, 2].map((i) => i < running));
    }
  });

  it('always has five weeks of the term behind it and two ahead', () => {
    for (const day of EVERY_DAY) {
      const { term } = clockOn(day);

      expect(term.startDate <= addDays(day, -35), day).toBe(true);
      expect(term.endDate >= addDays(day, 14), day).toBe(true);
    }
  });
});

describe('The school days around it', () => {
  it('skip the Sundays, and the holidays of the whole country', () => {
    const { pastDays, nextDays } = clockOn('2026-12-23');

    expect(pastDays).toEqual([
      '2026-12-22',
      '2026-12-21',
      '2026-12-19',
      '2026-12-18',
      '2026-12-16',
      '2026-12-15',
      '2026-12-14',
      '2026-12-12',
      '2026-12-11',
      '2026-12-10',
    ]);
    expect(nextDays.slice(0, 8)).toEqual([
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-02',
    ]);
  });

  it('start from the Saturday before and the Monday after a Sunday', () => {
    const { pastDays, nextDays } = clockOn('2026-12-27');

    expect(pastDays[0]).toBe('2026-12-26');
    expect(nextDays[0]).toBe('2026-12-28');
  });

  it('are those of this week and the next for the meals', () => {
    const twoWeeks = [
      ['2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11', '2027-03-12', '2027-03-13'],
      ['2027-03-15', '2027-03-16', '2027-03-17', '2027-03-18', '2027-03-19', '2027-03-22'],
    ].flat();

    expect(clockOn('2027-03-08').mealDays).toEqual(twoWeeks);
    expect(clockOn('2027-03-10').mealDays).toEqual(twoWeeks);
    expect(clockOn('2027-03-14').mealDays).toEqual(twoWeeks);
  });

  it('are never missing, and a meal is planned on each day the school is open', () => {
    for (const day of EVERY_DAY) {
      const { pastDays, nextDays, mealDays } = clockOn(day);

      expect([pastDays, nextDays, mealDays].map(({ length }) => length)).toEqual([10, 12, 12]);
      expect([...pastDays, ...nextDays, ...mealDays].filter((d) => !isSchoolDay(d))).toEqual([]);
      expect(mealDays.includes(day), day).toBe(isSchoolDay(day));
    }
  });
});

describe('The dates of the money', () => {
  it('fall on the last fifth of a month that is over', () => {
    expect(lastDueDay('2026-12-23')).toBe('2026-12-05');
    expect(lastDueDay('2026-12-06')).toBe('2026-12-05');
    expect(lastDueDay('2026-12-05')).toBe('2026-11-05');
    expect(lastDueDay('2027-01-02')).toBe('2026-12-05');
  });

  it('are in the term that is running', () => {
    for (const day of EVERY_DAY) {
      expect(lastDueDay(day) >= clockOn(day).term.startDate, day).toBe(true);
    }
  });

  it('come from the months before, over the end of a year too', () => {
    expect(monthBefore('2026-12-23', 1)).toBe('2026-11');
    expect(monthBefore('2027-01-31', 1)).toBe('2026-12');
    expect(monthBefore('2027-01-31', 2)).toBe('2026-11');
  });
});

describe('The instant the schools are written at', () => {
  it('is the present one', () => {
    const before = Date.now();

    const now = demoNow({});

    expect(now.getTime()).toBeGreaterThanOrEqual(before);
    expect(now.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('is another one when it is asked for', () => {
    expect(demoNow({ SEED_NOW: '2027-03-10' })).toEqual(new Date('2027-03-10T00:00:00.000Z'));
    expect(schoolYearOf(clockAt(demoNow({ SEED_NOW: '2027-08-01' })).today)).toBe('2027-2028');
  });

  it('refuses what is not a date', () => {
    expect(() => demoNow({ SEED_NOW: 'demain' })).toThrow(/SEED_NOW/);
  });

  it('reads the time of a clock in the school', () => {
    expect(instantAt('2026-12-23', '08:15')).toEqual(new Date('2026-12-23T07:15:00.000Z'));
  });
});
