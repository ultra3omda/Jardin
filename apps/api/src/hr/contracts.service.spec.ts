import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ContractStatus, UserRole } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import type { AuditTrailService } from '../common/audit/audit-trail.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import { ContractsService, endedTerms } from './contracts.service';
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
