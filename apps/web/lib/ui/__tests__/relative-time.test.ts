import { describe, expect, it } from 'vitest';

import { relativeTime } from '../relative-time';

const NOW = Date.parse('2026-12-23T12:00:00.000Z');

describe('relativeTime', () => {
  it.each([
    ['2026-12-23T11:59:15.000Z', "à l'instant"],
    ['2026-12-23T12:00:30.000Z', "à l'instant"],
    ['2026-12-23T11:55:00.000Z', 'il y a 5 min'],
    ['2026-12-23T09:10:00.000Z', 'il y a 2 h'],
    ['2026-12-20T12:00:00.000Z', 'il y a 3 j'],
  ])('%s → %s', (iso, expected) => {
    expect(relativeTime(iso, NOW)).toBe(expected);
  });
});
