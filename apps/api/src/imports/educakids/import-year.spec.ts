import { describe, expect, it } from 'vitest';

import { importYear, type YearEvidence } from './import-year';

const evidence = (data: Partial<YearEvidence> = {}): YearEvidence => ({
  given: null,
  extractedOn: null,
  paymentDays: [],
  today: '2026-12-23',
  ...data,
});

describe('importYear', () => {
  it('is the year of the day of the export', () => {
    expect(
      importYear(evidence({ extractedOn: '2026-09-10', paymentDays: ['2026-06-02'] })),
    ).toEqual({
      schoolYear: '2026-2027',
      origin: 'export',
      isUnusual: false,
    });
  });

  it('is the year of the latest payment when the export does not say its day', () => {
    const paymentDays = ['2025-10-05', '2026-11-03', '2025-12-01'];

    expect(importYear(evidence({ paymentDays }))).toMatchObject({
      schoolYear: '2026-2027',
      origin: 'payments',
    });
  });

  it('is the current one for want of anything better', () => {
    expect(importYear(evidence())).toMatchObject({ schoolYear: '2026-2027', origin: 'today' });
  });

  it('never fills another year than the current one without being told', () => {
    const old = evidence({ extractedOn: '2026-06-13' });

    expect(() => importYear(old)).toThrow(/2025-2026.*2026-2027.*--school-year/s);
    expect(importYear({ ...old, given: '2025-2026' })).toEqual({
      schoolYear: '2025-2026',
      origin: 'given',
      isUnusual: true,
    });
  });

  it('points at a given year that is not the one of the export', () => {
    const recent = evidence({ extractedOn: '2026-12-20', given: '2026-2027' });

    expect(importYear(recent).isUnusual).toBe(false);
    expect(importYear({ ...recent, extractedOn: '2026-06-13' }).isUnusual).toBe(true);
  });
});
