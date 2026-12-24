import { UserRole } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import type { AuditTrailService } from '../common/audit/audit-trail.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import { leaveAnswered, leaveCancelled, leaveRequested } from './hr-notice-texts';
import type { HrNotices } from './hr-notices.service';
import { computeBalance, computeLeaveDays, LeavesService } from './leaves.service';

const day = (date: string): Date => new Date(`${date}T00:00:00.000Z`);

describe('leave pure helpers', () => {
  it('computeLeaveDays counts inclusive calendar days', () => {
    expect(computeLeaveDays(day('2026-07-01'), day('2026-07-01'))).toBe(1);
    expect(computeLeaveDays(day('2026-07-01'), day('2026-07-10'))).toBe(10);
  });

  it('computeBalance subtracts from the allowance the days that fall in the year', () => {
    const taken = [
      { startDate: day('2026-07-01'), endDate: day('2026-07-05') },
      { startDate: day('2026-12-28'), endDate: day('2027-01-05') },
    ];

    expect(computeBalance(taken, 2026, 24)).toEqual({ takenDays: 9, remainingDays: 15 });
    expect(computeBalance(taken, 2027, 24)).toEqual({ takenDays: 5, remainingDays: 19 });
  });
});

describe('what people are told', () => {
  const leave = { id: 'l1', startDate: day('2026-07-01'), endDate: day('2026-07-10') };
  const oneDay = { ...leave, endDate: leave.startDate };

  it('names the days, once when there is only one', () => {
    expect(leaveRequested(leave, 'Olfa Ben Ali').body).toBe(
      'Olfa Ben Ali, du 1 juillet 2026 au 10 juillet 2026.',
    );
    // The word of the button and of the status, on the web and on the phone.
    expect(leaveAnswered(oneDay, null)).toMatchObject({
      title: 'Congé approuvé',
      body: 'Votre congé du 1 juillet 2026 est approuvé.',
    });
  });

  it('gives the reason of a refusal', () => {
    expect(leaveAnswered(leave, 'Examens')).toMatchObject({
      title: 'Congé refusé',
      body: expect.stringContaining('est refusé. Motif : Examens'),
      data: { leaveId: 'l1' },
    });
  });

  it('tells a request from a leave already approved', () => {
    expect(leaveCancelled(leave, 'PENDING').body).toContain('annulé votre demande de congé du');
    expect(leaveCancelled(leave, 'APPROVED').body).toContain('annulé votre congé du');
  });
});

describe('LeavesService', () => {
  // Who asks, answers and cancels is in test/leave-requests.e2e-spec.ts.
  it('lets only the direction answer', async () => {
    const service = new LeavesService(
      {} as PrismaService,
      {} as AuditTrailService,
      {} as HrNotices,
    );
    const teacher = {
      actor: { id: 't', email: 't@school.test', tenantId: 's', role: UserRole.TEACHER },
      meta: {},
    };

    await expect(service.review('l1', { status: 'APPROVED' }, teacher)).rejects.toMatchObject({
      response: { code: 'HR_ADMIN_REQUIRED' },
    });
  });
});
