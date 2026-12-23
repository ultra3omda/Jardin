import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../common/prisma/prisma.service';
import { findCurrentTerm } from './current-term';

const term = (name: string, startDate: string, endDate: string, isClosed = false) => ({
  id: name,
  tenantId: 'school',
  name,
  schoolYear: '2026-2027',
  startDate: new Date(startDate),
  endDate: new Date(endDate),
  isClosed,
});

/** A school as it is in September: the three terms exist and all of them are open. */
const terms = [
  term('T3', '2027-04-05', '2027-06-30'),
  term('T1', '2026-09-15', '2026-12-18'),
  term('T2', '2027-01-04', '2027-03-26'),
];

function schoolWith(periods: typeof terms, timezone = 'Africa/Tunis') {
  return {
    tenant: { findUnique: vi.fn().mockResolvedValue({ timezone }) },
    gradePeriod: { findMany: vi.fn().mockResolvedValue(periods) },
  } as unknown as PrismaService;
}

const currentTermOn = async (at: string, periods = terms, timezone?: string) =>
  (await findCurrentTerm(schoolWith(periods, timezone), 'school', new Date(at)))?.name ?? null;

describe('findCurrentTerm', () => {
  it('is the term that contains today, whatever is open', async () => {
    expect(await currentTermOn('2026-11-10T10:00:00Z')).toBe('T1');
    expect(await currentTermOn('2027-02-01T10:00:00Z')).toBe('T2');
  });

  it('stays the last one started during the holidays between two terms', async () => {
    expect(await currentTermOn('2026-12-28T10:00:00Z')).toBe('T1');
  });

  it('is the first one to come before the year starts', async () => {
    expect(await currentTermOn('2026-09-01T10:00:00Z')).toBe('T1');
  });

  it('is the closed one while it is still running', async () => {
    const [t3, t1, t2] = terms;
    const closed = [t3!, { ...t1!, isClosed: true }, t2!];

    expect(await currentTermOn('2026-12-18T10:00:00Z', closed)).toBe('T1');
  });

  it("counts the days of the school's own time zone", async () => {
    // 23:30 in London on the 3rd is already the 4th, first day of T2, in Tunis.
    expect(await currentTermOn('2027-01-03T23:30:00Z')).toBe('T2');
    expect(await currentTermOn('2027-01-03T23:30:00Z', terms, 'Europe/London')).toBe('T1');
  });

  it('is unknown for a school without any term', async () => {
    expect(await currentTermOn('2026-11-10T10:00:00Z', [])).toBeNull();
  });
});
