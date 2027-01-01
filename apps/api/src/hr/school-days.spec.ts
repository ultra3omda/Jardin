import { describe, expect, it } from 'vitest';

import { schoolDayOf } from './school-days';

const TUNIS = 'Africa/Tunis';
const FIRST = new Date('2026-09-01T00:00:00.000Z');

describe('schoolDayOf', () => {
  it('reads a day, or the midnight of a phone', () => {
    expect(schoolDayOf('2026-09-01', TUNIS)).toEqual(FIRST);
    expect(schoolDayOf('2026-08-31T23:00:00.000Z', TUNIS)).toEqual(FIRST);
  });

  it.each(['2026-09-01T10', '2026-09-01T'])('refuses "%s", which is not a time', (sent) => {
    expect(() => schoolDayOf(sent, TUNIS)).toThrow(
      expect.objectContaining({ response: expect.objectContaining({ code: 'DAY_NOT_READABLE' }) }),
    );
  });
});
