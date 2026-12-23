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

/** A school where each pupil `s1` has one parent, `parent of s1`. */
function setUp() {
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
      fanoutAbsence: async (_: string, parent: string) => void told.push(`${parent}: absent`),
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
      't1',
      '2026-10-14',
      ['s1', 's2', 's3'].map((studentId) => ({ studentId, from: null, to: ABSENT })),
    );
    service.schedule('t1', '2026-10-14', [{ studentId: 's3', from: ABSENT, to: PRESENT }]);
    await vi.runAllTimersAsync();

    expect(told).toEqual([
      'parent of s1: absent',
      'parent of s2: absent',
      'parent of s3: absent',
      'parent of s3: finally there',
    ]);
  });
});
