import { AttendanceStatus } from '@prisma/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../common/prisma/prisma.service';
import type { TenantContextService } from '../common/tenant/tenant-context.service';
import type { NotificationFanoutService } from '../notifications/notification-fanout.service';
import type { NotificationsService } from '../notifications/notifications.service';
import { AttendanceNoticesService } from './attendance-notices.service';
import { FamilyNoticesService } from './classroom/family-notices.service';

const { ABSENT, PRESENT } = AttendanceStatus;

interface Asked {
  where: { studentId: { in: string[] } };
}

const DAY = '2026-10-14';
const PETITS = { tenantId: 't1', classId: 'petits', day: DAY };
const GRANDS = { tenantId: 't1', classId: 'grands', day: DAY };

/** The mail of this parent never leaves. */
const UNREACHABLE = 'parent of s1';

/** A school where each pupil `s1` has one parent, `parent of s1`. */
function setUp({ unreachable }: { unreachable?: string } = {}) {
  const findMany = async ({ where }: Asked) =>
    where.studentId.in.map((studentId) => ({
      studentId,
      parentUserId: `parent of ${studentId}`,
      student: { firstName: 'Lina', lastName: 'Ben Ali' },
    }));
  const told: string[] = [];
  const service = new AttendanceNoticesService(
    new FamilyNoticesService(
      { parentStudent: { findMany } } as unknown as PrismaService,
      {
        runDetached: (work: () => Promise<unknown>) => void work(),
      } as unknown as TenantContextService,
    ),
    {
      fanoutAbsence: async (_: string, parent: string) => {
        if (parent === unreachable) await new Promise(() => undefined);
        told.push(`${parent}: absent`);
      },
    } as unknown as NotificationFanoutService,
    {
      create: async (_: string, { userId }: { userId: string }) =>
        void told.push(`${userId}: finally there`),
    } as unknown as NotificationsService,
  );
  return { service, told };
}

describe('AttendanceNoticesService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('tells of an absence before its correction, however many families are waiting', async () => {
    const { service, told } = setUp();

    service.schedule(
      PETITS,
      ['s1', 's2', 's3'].map((studentId) => ({ studentId, from: null, to: ABSENT })),
    );
    service.schedule(PETITS, [{ studentId: 's3', from: ABSENT, to: PRESENT }]);
    await vi.runAllTimersAsync();

    expect(told).toEqual([
      'parent of s1: absent',
      'parent of s2: absent',
      'parent of s3: absent',
      'parent of s3: finally there',
    ]);
  });

  it('does not keep another class waiting for a mail that does not leave', async () => {
    const { service, told } = setUp({ unreachable: UNREACHABLE });

    service.schedule(PETITS, [{ studentId: 's1', from: null, to: ABSENT }]);
    service.schedule(GRANDS, [{ studentId: 's2', from: null, to: ABSENT }]);
    await vi.advanceTimersByTimeAsync(1_000);

    expect(told).toEqual(['parent of s2: absent']);
  });
});
