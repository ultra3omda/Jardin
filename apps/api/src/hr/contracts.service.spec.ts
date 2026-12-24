import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ContractStatus, UserRole } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import type { AuditTrailService } from '../common/audit/audit-trail.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import { ContractsService, endedTerms, movedEnd } from './contracts.service';
import { schoolDay, schoolDayOf } from './school-days';

const TUNIS = 'Africa/Tunis';
const day = (date: string): Date => new Date(`${date}T00:00:00.000Z`);

describe('the day somebody means', () => {
  it('is the one written, or the one it is at the school at that moment', () => {
    expect(schoolDayOf('2026-09-01', TUNIS)).toEqual(day('2026-09-01'));
    expect(schoolDayOf('2026-09-01T00:00:00.000Z', TUNIS)).toEqual(day('2026-09-01'));
    // A phone in Tunis sends its own midnight.
    expect(schoolDayOf('2026-08-31T23:00:00.000Z', TUNIS)).toEqual(day('2026-09-01'));
    expect(schoolDay(new Date('2026-08-31T23:00:00.000Z'), TUNIS)).toEqual(day('2026-09-01'));
  });
});

describe('ending a contract', () => {
  const today = day('2026-12-23');
  const contract = (endDate: Date | null, status: ContractStatus = ContractStatus.ACTIVE) => ({
    status,
    startDate: day('2025-09-01'),
    endDate,
  });

  it('stops it today, whether it had an end or not', () => {
    const stopped = { status: ContractStatus.ENDED, endDate: today };

    expect(endedTerms(contract(null), today)).toEqual(stopped);
    expect(endedTerms(contract(day('2027-06-30')), today)).toEqual(stopped);
  });

  it('keeps the end of one whose term is past', () => {
    expect(endedTerms(contract(day('2026-06-30')), today)).toEqual({
      status: ContractStatus.ENDED,
      endDate: day('2026-06-30'),
    });
  });

  it('changes nothing in one already ended', () => {
    expect(endedTerms(contract(day('2026-06-30'), ContractStatus.ENDED), today)).toEqual({});
  });

  it('is refused for one that has not started', () => {
    const later = { ...contract(null), startDate: day('2027-01-01') };

    expect(() => endedTerms(later, today)).toThrow(BadRequestException);
  });
});

describe('moving the end of a contract that is over', () => {
  const now = new Date('2026-12-23T09:00:00.000Z');
  const over = { status: ContractStatus.ENDED, endDate: day('2026-11-10') };
  const moved = (contract: Parameters<typeof movedEnd>[0], end: string | null) =>
    movedEnd(contract, end, TUNIS, now);

  it('makes it run again, until a day to come or without an end', () => {
    const again = { status: ContractStatus.ACTIVE };

    expect(moved(over, '2027-01-10')).toEqual({ ...again, endDate: day('2027-01-10') });
    expect(moved(over, null)).toEqual({ ...again, endDate: null });
  });

  it('leaves it over when it only stopped another day than the one written', () => {
    expect(moved(over, '2026-12-10')).toEqual({ endDate: day('2026-12-10') });
    expect(moved(over, '2026-12-23')).toEqual({ endDate: day('2026-12-23') });
  });

  it('leaves it over when the same end is sent again', () => {
    // Stopped early, it still has the end it was signed for, written as the phones used to.
    const early = { ...over, endDate: new Date('2027-06-29T23:00:00.000Z') };

    expect(moved(early, '2027-06-30')).toEqual({ endDate: day('2027-06-30') });
  });

  it('only changes the end of one that runs', () => {
    const running = { status: ContractStatus.ACTIVE, endDate: null };

    expect(moved(running, '2027-01-10')).toEqual({ endDate: day('2027-01-10') });
  });
});

describe('ContractsService', () => {
  // What is written, read and recorded is in test/employment-contracts.e2e-spec.ts.
  const service = new ContractsService({} as PrismaService, {} as AuditTrailService);
  const NEW = { userId: 't', type: 'CDI', startDate: '2026-09-01', baseSalary: 2200 } as const;
  const author = (role: UserRole, tenantId: string | null = 's') => ({
    actor: { id: 'u', email: 'u@school.test', tenantId, role },
    meta: {},
  });

  it('lets only the direction write', async () => {
    const teacher = author(UserRole.TEACHER);

    for (const attempt of [
      () => service.create(NEW, teacher),
      () => service.update('c', { baseSalary: 1 }, teacher),
      () => service.end('c', teacher),
      () => service.remove('c', teacher),
    ]) {
      await expect(attempt()).rejects.toThrow(ForbiddenException);
    }
  });

  it('needs a school', async () => {
    await expect(service.create(NEW, author(UserRole.SUPER_ADMIN, null))).rejects.toMatchObject({
      response: { code: 'TENANT_REQUIRED' },
    });
  });
});
