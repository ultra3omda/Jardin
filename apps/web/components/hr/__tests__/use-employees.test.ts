import { describe, expect, it } from 'vitest';

import { anAccount } from '@/components/accounts/__tests__/an-account';
import { payableIn } from '../use-employees';

describe('those who left and may still be paid', () => {
  const rim = anAccount('rim', 'Rim', { deletedAt: '2026-09-30T17:00:00.000Z' });

  it('are offered for the month they left, and while a notice may be paid', () => {
    expect(payableIn('2026-09', [rim])).toEqual([rim]);
    expect(payableIn('2026-12', [rim])).toEqual([rim]);
    expect(payableIn('2027-01', [rim])).toEqual([]);
  });

  it('wait for a whole month, where it is typed as a text', () => {
    expect(payableIn('', [rim])).toEqual([]);
    expect(payableIn('2026-1', [rim])).toEqual([]);
  });
});
