import { UserRole } from '@prisma/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { PrismaService } from '../common/prisma/prisma.service';
import { DashboardService } from './dashboard.service';

const TERM = {
  id: 'term-1',
  name: 'Trimestre 1',
  startDate: new Date('2026-09-15'),
  endDate: new Date('2026-12-31'),
};

const none = () => vi.fn().mockResolvedValue(0);
const empty = () => vi.fn().mockResolvedValue([]);

/** A school of 600 pupils, where nothing was recorded today. */
function fakeSchool() {
  return {
    tenant: {
      findUnique: vi.fn().mockResolvedValue({ timezone: 'Africa/Tunis', type: 'MIXED' }),
    },
    classTeacher: { findMany: vi.fn().mockResolvedValue([{ classId: 'c1' }, { classId: 'c1' }]) },
    parentStudent: { findMany: empty() },
    student: { count: vi.fn().mockResolvedValue(600) },
    class: { count: vi.fn().mockResolvedValue(40) },
    gradePeriod: { findMany: vi.fn().mockResolvedValue([TERM]) },
    grade: { findMany: empty(), count: none() },
    attendance: { groupBy: empty(), findMany: empty() },
    announcement: { findMany: empty() },
    invoice: { aggregate: vi.fn().mockResolvedValue({ _count: 0, _sum: { amount: null } }) },
    payment: { aggregate: vi.fn().mockResolvedValue({ _sum: { amount: null } }) },
    dailyLogEntry: { count: none() },
    activity: { count: none() },
    timeSlot: { count: none() },
    canteenReservation: { count: none() },
    busRoute: { count: none() },
    infirmaryVisit: { count: none() },
    employmentContract: { count: none() },
    $queryRaw: vi.fn().mockResolvedValue([]),
  };
}

const as = (role: UserRole, tenantId: string | null = 'school-1'): AuthenticatedUser => ({
  id: 'reader',
  email: 'reader@ecole.example',
  tenantId,
  role,
});

describe('DashboardService.overview', () => {
  let school: ReturnType<typeof fakeSchool>;
  const overview = (reader: AuthenticatedUser) =>
    new DashboardService(school as unknown as PrismaService).overview(reader);

  beforeEach(() => {
    // Half past midnight on Wednesday in Tunis; the server is still on Tuesday.
    vi.useFakeTimers({ now: new Date('2026-12-22T23:30:00Z') });
    school = fakeSchool();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is about the day it is at the school', async () => {
    const seen = await overview(as(UserRole.SCHOOL_ADMIN));

    expect(seen.today).toBe('2026-12-23');
    const day = new Date('2026-12-23T00:00:00Z');
    expect(school.attendance.groupBy.mock.calls[0]?.[0].where.date).toEqual(day);
    expect(school.dailyLogEntry.count.mock.calls[0]?.[0].where.date).toEqual(day);
    expect(school.activity.count.mock.calls[0]?.[0].where.scheduledAt).toEqual({
      gte: new Date('2026-12-22T23:00:00Z'),
      lt: new Date('2026-12-23T23:00:00Z'),
    });
  });

  it.each([UserRole.SCHOOL_ADMIN, UserRole.STAFF, UserRole.TEACHER, UserRole.PARENT])(
    'never reads a whole table for %s',
    async (role) => {
      school.attendance.groupBy.mockResolvedValue([
        { classId: 'c1', status: 'ABSENT', _count: 25 },
      ]);

      await overview(as(role));

      const reads = [school.grade, school.attendance, school.announcement].flatMap(
        ({ findMany }) => findMany.mock.calls,
      );
      expect(reads).toHaveLength(3);
      for (const [query] of reads) expect(query.take).toBeLessThanOrEqual(8);
    },
  );

  it('asks for the invoices only when the reader may open them', async () => {
    await overview(as(UserRole.STAFF));
    await overview(as(UserRole.TEACHER));
    expect(school.invoice.aggregate).not.toHaveBeenCalled();

    await overview(as(UserRole.SCHOOL_ADMIN));
    expect(school.invoice.aggregate).toHaveBeenCalled();
  });

  it('counts a class once, even when a teacher has several subjects there', async () => {
    const seen = await overview(as(UserRole.TEACHER));

    expect(seen.classesCount).toBe(1);
    expect(school.student.count.mock.calls[0]?.[0].where.classId).toEqual({ in: ['c1'] });
  });

  it('counts nothing for an account that belongs to no school', async () => {
    const seen = await overview(as(UserRole.SUPER_ADMIN, null));

    expect(seen).toMatchObject({ today: null, totalStudents: 0, attendanceTaken: false });
    expect(school.student.count).not.toHaveBeenCalled();
  });
});
