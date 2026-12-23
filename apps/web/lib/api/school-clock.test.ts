import { describe, expect, it } from 'vitest';

import { addDays, formatDay, schoolClock } from './school-clock';

/** Four hours ahead of UTC all year round: no computer of the team is on that time. */
const dubai = schoolClock('Asia/Dubai');
const paris = schoolClock('Europe/Paris');

describe('schoolClock', () => {
  it('reads what is typed as the time of the school, not of the computer', () => {
    expect(dubai.toInstant('2026-12-23T08:30')).toBe('2026-12-23T04:30:00.000Z');
  });

  it('fills a field with the time of the school, also when it is another day there', () => {
    expect(dubai.toField('2026-12-23T04:30:00.000Z')).toBe('2026-12-23T08:30');
    expect(dubai.toField('2026-12-23T20:00:00.000Z')).toBe('2026-12-24T00:00');
  });

  it.each(['2026-07-01T09:15', '2026-12-23T09:15'])(
    'gives back the same field after a round trip, summer and winter (%s)',
    (typed) => {
      expect(paris.toField(paris.toInstant(typed))).toBe(typed);
    },
  );

  it('keeps an instant as it was when its field did not change', () => {
    const recorded = '2026-12-23T04:30:42.118Z';

    expect(dubai.toInstant(dubai.toField(recorded), recorded)).toBe(recorded);
    expect(dubai.toInstant('2026-12-23T08:31', recorded)).toBe('2026-12-23T04:31:00.000Z');
  });

  it('writes an instant with its year, on the clock of the school', () => {
    expect(dubai.show('2026-12-23T04:30:00.000Z')).toMatch(/^23 déc\. 2026.* 08:30$/);
  });
});

describe('addDays', () => {
  it('counts on the calendar, across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });
});

describe('formatDay', () => {
  it('writes the day itself, whatever the time zone of the computer', () => {
    expect(formatDay('2026-01-05')).toBe('05/01/2026');
    expect(formatDay('2026-01-05T00:00:00.000Z', { weekday: 'long' })).toBe('lundi');
  });
});
