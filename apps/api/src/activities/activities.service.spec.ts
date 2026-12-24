import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AttendanceStatus, UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import { ActivitiesService } from './activities.service';
import type { ActivityReportNoticesService } from './activity-report-notices.service';
import { ParticipationsService } from './participations.service';

const admin: AuthenticatedUser = {
  id: 'u1',
  email: 'a@t.test',
  tenantId: 't1',
  role: UserRole.SCHOOL_ADMIN,
};

const PAINTING = { id: 'a1', tenantId: 't1', name: 'Peinture', classId: 'c1', class: null };

function makePrisma() {
  return {
    activity: { findFirst: vi.fn().mockResolvedValue({ ...PAINTING, report: null }) },
    activityParticipation: {
      createMany: vi.fn(({ data }: { data: object[] }) => Promise.resolve({ count: data.length })),
      findMany: vi.fn().mockResolvedValue([]),
    },
    student: { findFirst: vi.fn().mockResolvedValue({ firstName: 'Lina', lastName: 'Ayari' }) },
    attendance: { findMany: vi.fn().mockResolvedValue([]) },
    auditLog: { create: vi.fn() },
  };
}

const onRollCall = (studentId: string, status: AttendanceStatus) => ({
  studentId,
  status,
  student: { deletedAt: null },
});

describe('Activities', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let notices: { schedule: ReturnType<typeof vi.fn> };
  let activities: ActivitiesService;
  let participations: ParticipationsService;

  beforeEach(() => {
    prisma = makePrisma();
    notices = { schedule: vi.fn() };
    const db = prisma as unknown as PrismaService;
    const audit = new AuditTrailService(db);
    activities = new ActivitiesService(db, audit);
    participations = new ParticipationsService(
      db,
      audit,
      notices as unknown as ActivityReportNoticesService,
    );
  });

  it('belong to a school', async () => {
    await expect(
      activities.create({ name: 'Chorale' }, { ...admin, tenantId: null }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('take no pupil from outside the school', async () => {
    prisma.student.findFirst.mockResolvedValueOnce(null);

    await expect(
      participations.add('a1', { studentId: 'stranger' }, admin, {}),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('take those who came to class, late or not, and nobody else', async () => {
    prisma.attendance.findMany.mockResolvedValueOnce([
      onRollCall('here', AttendanceStatus.PRESENT),
      onRollCall('late', AttendanceStatus.LATE),
      onRollCall('sick', AttendanceStatus.ABSENT),
      onRollCall('excused', AttendanceStatus.EXCUSED),
    ]);

    const filled = await participations.fillFromAttendance('a1', { date: '2026-10-14' }, admin, {});

    expect(filled).toMatchObject({ present: 1, late: 1, added: 2 });
    const [{ data }] = prisma.activityParticipation.createMany.mock.calls[0]!;
    expect(data).toEqual([
      expect.objectContaining({ studentId: 'here', tenantId: 't1', activityId: 'a1' }),
      expect.objectContaining({ studentId: 'late', tenantId: 't1', activityId: 'a1' }),
    ]);
  });

  it('cannot be filled without a class', async () => {
    prisma.activity.findFirst.mockResolvedValueOnce({ ...PAINTING, classId: null, report: null });

    await expect(participations.fillFromAttendance('a1', {}, admin, {})).rejects.toMatchObject({
      response: { code: 'ACTIVITY_HAS_NO_CLASS' },
    });
  });

  it.each([
    ['shown', true, 1],
    ['still hidden', false, 0],
  ])('announce a report that is %s to those who join', async (_what, visibleToParent, times) => {
    const report = { title: 'Belle matinée', visibleToParent };
    prisma.activity.findFirst.mockResolvedValueOnce({ ...PAINTING, report });

    await participations.add('a1', { studentId: 's1' }, admin, {});

    expect(notices.schedule).toHaveBeenCalledTimes(times);
  });
});
