import { describe, expect, it } from 'vitest';

import { feeTitle } from './fee-title';

describe('feeTitle', () => {
  it('names the fee and the month in French', () => {
    expect(feeTitle('FRAIS SCOLARITE', 'February')).toBe('FRAIS SCOLARITE — février');
    expect(feeTitle('Cantine', ' AUGUST ')).toBe('Cantine — août');
  });

  it('keeps a month it does not know as it is', () => {
    expect(feeTitle('Cantine', 'Trimestre 1')).toBe('Cantine — Trimestre 1');
  });

  it('leaves out what the export does not say', () => {
    expect(feeTitle('Cantine', '')).toBe('Cantine');
    expect(feeTitle('', 'May')).toBe('mai');
    expect(feeTitle('', '')).toBe('Reprise EducaKids');
  });
});
