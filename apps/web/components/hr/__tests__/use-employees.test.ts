import { describe, expect, it } from 'vitest';

import { anAccount } from '@/components/accounts/__tests__/an-account';
import { employeeOption, payableIn } from '../use-employees';

describe('the choice of an employee', () => {
  it('tells two people of the same name apart by their address', () => {
    expect(employeeOption(anAccount('rim', 'Rim')).label).toBe('Rim Gharbi (rim@ecole.test)');
  });

  it('leaves out an address that an import had to invent', () => {
    const rim = anAccount('rim', 'Rim', { email: 'rim@ecole.invalid' });

    expect(employeeOption(rim).label).toBe('Rim Gharbi');
  });
});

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
