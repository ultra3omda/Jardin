import { describe, expect, it } from 'vitest';

import { asWritten } from './as-written';

describe('asWritten', () => {
  it('leaves a number as it is in the languages read from the left', () => {
    expect(['fr', 'en', 'es'].map((locale) => asWritten('2026-000123', locale as 'fr'))).toEqual([
      '2026-000123',
      '2026-000123',
      '2026-000123',
    ]);
  });

  it('gives it a direction of its own in Arabic, where its two halves would change places', () => {
    expect(asWritten('2026-000123', 'ar')).toBe('\u20682026-000123\u2069');
  });
});
