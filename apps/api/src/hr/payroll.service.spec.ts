import { ForbiddenException } from '@nestjs/common';
import { ContractStatus, Prisma, UserRole } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import type { AuditTrailService } from '../common/audit/audit-trail.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import { contractForMonth, daysOfMonth } from './contract-in-force';
import { PayrollService } from './payroll.service';
import { computePayslipTotals } from './payslip-totals';

const TUNIS = 'Africa/Tunis';
const D = (value: string | number) => new Prisma.Decimal(value);

describe('computePayslipTotals', () => {
  it('gross = base + earnings, net = gross − deductions', () => {
    const totals = computePayslipTotals(D('2000'), [
      { kind: 'EARNING', amount: D('150') },
      { kind: 'DEDUCTION', amount: D('80.5') },
    ]);

    expect(totals.grossSalary.toString()).toBe('2150');
    expect(totals.totalDeductions.toString()).toBe('80.5');
    expect(totals.netSalary.toString()).toBe('2069.5');
  });

  it('no components → gross = net = base', () => {
    const totals = computePayslipTotals(D('1800'), []);

    expect(totals.grossSalary.toString()).toBe('1800');
    expect(totals.netSalary.toString()).toBe('1800');
    expect(totals.totalDeductions.toString()).toBe('0');
  });

  it('is right to the millime, where ordinary numbers are not', () => {
    const tenths = Array.from(
      { length: 3 },
      () => ({ kind: 'EARNING', amount: D('0.1') }) as const,
    );

    expect(computePayslipTotals(D('0.001'), tenths).netSalary.toString()).toBe('0.301');
  });
});

describe('contractForMonth', () => {
  const contract = (startDate: string, endDate: string | null = null) => ({
    status: ContractStatus.ACTIVE as ContractStatus,
    startDate: new Date(startDate),
    endDate: endDate === null ? null : new Date(endDate),
    updatedAt: new Date('2026-09-01'),
  });

  it('knows the length of each month', () => {
    expect(daysOfMonth('2026-12')).toEqual({ first: '2026-12-01', last: '2026-12-31' });
    expect(daysOfMonth('2027-02')).toEqual({ first: '2027-02-01', last: '2027-02-28' });
    expect(daysOfMonth('2028-02')).toEqual({ first: '2028-02-01', last: '2028-02-29' });
  });

  it('takes the one that replaced the other in the middle of a month', () => {
    const before = contract('2025-09-01', '2026-12-14');
    const after = contract('2026-12-15');

    expect(contractForMonth([before, after], '2026-12', TUNIS)).toBe(after);
    expect(contractForMonth([after, before], '2026-11', TUNIS)).toBe(before);
  });

  it('reads the day of the school: the phones send its midnight, which is the day before in UTC', () => {
    const january = contract('2026-12-31T23:00:00.000Z');

    expect(contractForMonth([january], '2026-12', TUNIS)).toBeUndefined();
    expect(contractForMonth([january], '2027-01', TUNIS)).toBe(january);
  });

  it('stops a contract that was ended early, although it still has the end it was signed for', () => {
    const ended = {
      ...contract('2025-09-01', '2027-06-30'),
      status: ContractStatus.ENDED,
      updatedAt: new Date('2026-11-10T09:00:00.000Z'),
    };

    expect(contractForMonth([ended], '2026-11', TUNIS)).toBe(ended);
    expect(contractForMonth([ended], '2026-12', TUNIS)).toBeUndefined();
  });

  it('finds none for a month without a contract', () => {
    expect(contractForMonth([], '2026-12', TUNIS)).toBeUndefined();
    expect(contractForMonth([contract('2027-01-01')], '2026-12', TUNIS)).toBeUndefined();
  });
});

describe('PayrollService', () => {
  // How payslips are made, issued and cancelled is in test/payslips.e2e-spec.ts.
  it('is for the direction only', async () => {
    const service = new PayrollService({} as PrismaService, {} as AuditTrailService);
    const author = {
      actor: { id: 't', email: 't@school.test', tenantId: 's', role: UserRole.TEACHER },
      meta: {},
    };

    const refused = [
      () => service.generate({ userId: 't', period: '2026-12' }, author),
      () => service.addComponent('p', { label: 'Prime', kind: 'EARNING', amount: 1 }, author),
      () => service.removeComponent('p', 'l', author),
      () => service.issue('p', author),
      () => service.cancel('p', { reason: 'Erreur' }, author),
      () => service.remove('p', author),
    ];

    for (const attempt of refused) await expect(attempt()).rejects.toThrow(ForbiddenException);
  });
});
