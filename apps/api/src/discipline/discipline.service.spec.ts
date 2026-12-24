import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FamilyNoticesService } from '../attendance/classroom/family-notices.service';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { AuditTrailService } from '../common/audit/audit-trail.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import type { NotificationFanoutService } from '../notifications/notification-fanout.service';
import { DisciplineService } from './discipline.service';

/** Who may do what, and what is kept, is proved on a real database: test/discipline*.e2e-spec.ts. */

const director: AuthenticatedUser = {
  id: 'u1',
  email: 'direction@school.test',
  tenantId: 't1',
  role: UserRole.SCHOOL_ADMIN,
};

const stored = {
  id: 'i1',
  tenantId: 't1',
  studentId: 's1',
  classId: null,
  type: 'MAJOR',
  occurredAt: new Date('2026-05-30'),
  description: 'Bagarre dans la cour.',
  sanction: null,
  status: 'OPEN',
  resolutionNote: null,
  resolvedAt: null,
  reportedById: 'u1',
  resolvedById: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
  student: { firstName: 'Aya', lastName: 'Ben Ali' },
};

const report = {
  studentId: 's1',
  type: 'MAJOR',
  occurredAt: '2026-05-30',
  description: 'Bagarre dans la cour.',
} as const;

function fakeDatabase() {
  const tables = {
    $executeRaw: vi.fn(),
    student: { count: vi.fn().mockResolvedValue(1) },
    disciplineIncident: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue(stored),
    },
  };
  return { ...tables, $transaction: vi.fn((work: (tx: unknown) => unknown) => work(tables)) };
}

describe('DisciplineService', () => {
  let database: ReturnType<typeof fakeDatabase>;
  const families = { schedule: vi.fn() };
  const fanout = { fanoutDisciplineIncident: vi.fn().mockResolvedValue(undefined) };
  let service: DisciplineService;

  beforeEach(() => {
    vi.clearAllMocks();
    database = fakeDatabase();
    service = new DisciplineService(
      database as unknown as PrismaService,
      families as unknown as FamilyNoticesService,
      fanout as unknown as NotificationFanoutService,
      { record: vi.fn() } as unknown as AuditTrailService,
    );
  });

  it('refuses an account that works for no school', async () => {
    const nobody = { ...director, tenantId: null };

    await expect(service.create(report, nobody)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.getById('i1', nobody)).rejects.toBeInstanceOf(ForbiddenException);
    expect(database.disciplineIncident.create).not.toHaveBeenCalled();
  });

  it('tells the parents how serious the incident is', async () => {
    await service.create(report, director);

    const [tenantId, studentIds, tell] = families.schedule.mock.calls[0]!;
    await tell({ parentUserId: 'p1', studentId: 's1', studentName: 'Aya Ben Ali' });
    expect([tenantId, studentIds]).toEqual(['t1', ['s1']]);
    expect(fanout.fanoutDisciplineIncident).toHaveBeenCalledWith(
      't1',
      'p1',
      'Aya Ben Ali',
      'MAJOR',
    );
  });

  it('tells nobody when the same incident is sent again', async () => {
    database.disciplineIncident.findFirst.mockResolvedValue(stored);

    await expect(service.create(report, director)).resolves.toMatchObject({ id: 'i1' });
    expect(database.disciplineIncident.create).not.toHaveBeenCalled();
    expect(families.schedule).not.toHaveBeenCalled();
  });
});
