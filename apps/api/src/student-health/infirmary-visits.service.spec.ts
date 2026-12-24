import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { AuditTrailService } from '../common/audit/audit-trail.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import type { TenantContextService } from '../common/tenant/tenant-context.service';
import type { NotificationFanoutService } from '../notifications/notification-fanout.service';
import type { UpdateInfirmaryVisitDto } from './dto/infirmary-visit.dto';
import { InfirmaryVisitsService } from './infirmary-visits.service';

const staff: AuthenticatedUser = { id: 'u1', email: 'a@t.test', tenantId: 't1', role: UserRole.STAFF };
const parent: AuthenticatedUser = { id: 'p1', email: 'p@t.test', tenantId: 't1', role: UserRole.PARENT };

const visitRow = {
  id: 'v1',
  tenantId: 't1',
  studentId: 's1',
  visitedAt: new Date('2026-05-30T09:30:00.000Z'),
  reason: 'fièvre',
  treatment: null,
  temperature: null,
  outcome: 'EMERGENCY',
  recordedById: 'u1',
  createdAt: new Date(),
  updatedAt: new Date(),
  student: { firstName: 'A', lastName: 'B' },
};

function makePrisma() {
  const models = {
    infirmaryVisit: {
      create: vi.fn().mockResolvedValue(visitRow),
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    parentStudent: {
      findMany: vi.fn().mockResolvedValue([{ studentId: 's1', parentUserId: 'p1' }]),
    },
    student: { findFirst: vi.fn().mockResolvedValue({ id: 's1', firstName: 'A', lastName: 'B' }) },
  };
  // Services write in a transaction: here it runs on the same fake models.
  return { ...models, $transaction: vi.fn((run: (tx: typeof models) => unknown) => run(models)) };
}

function makeFanout() {
  return {
    fanoutInfirmaryVisit: vi.fn().mockResolvedValue(undefined),
    countReachable: vi.fn().mockResolvedValue(1),
  };
}

describe('InfirmaryVisitsService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let fanout: ReturnType<typeof makeFanout>;
  let service: InfirmaryVisitsService;

  beforeEach(() => {
    prisma = makePrisma();
    fanout = makeFanout();
    service = new InfirmaryVisitsService(
      prisma as unknown as PrismaService,
      fanout as unknown as NotificationFanoutService,
      {
        runDetached: (fn: () => unknown) => {
          void Promise.resolve().then(fn).catch(() => undefined);
        },
      } as unknown as TenantContextService,
      { record: vi.fn() } as unknown as AuditTrailService,
    );
  });

  it('create throws TENANT_REQUIRED without a tenant', async () => {
    await expect(
      service.create(
        { studentId: 's1', visitedAt: '2026-05-30T09:30:00.000Z', reason: 'x' },
        { ...staff, tenantId: null },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('fans out to parents when the outcome is EMERGENCY', async () => {
    await service.create(
      { studentId: 's1', visitedAt: '2026-05-30T09:30:00.000Z', reason: 'x', outcome: 'EMERGENCY' },
      staff,
    );
    await new Promise((r) => setImmediate(r));
    expect(fanout.fanoutInfirmaryVisit).toHaveBeenCalledWith('t1', 'p1', 'A B', 'EMERGENCY');
  });

  it('does NOT fan out when the outcome is RETURNED_TO_CLASS', async () => {
    prisma.infirmaryVisit.create.mockResolvedValueOnce({ ...visitRow, outcome: 'RETURNED_TO_CLASS' });
    await service.create(
      {
        studentId: 's1',
        visitedAt: '2026-05-30T09:30:00.000Z',
        reason: 'x',
        outcome: 'RETURNED_TO_CLASS',
      },
      staff,
    );
    await new Promise((r) => setImmediate(r));
    expect(fanout.fanoutInfirmaryVisit).not.toHaveBeenCalled();
  });

  describe('says how many parents a message gets to', () => {
    const visit = { studentId: 's1', visitedAt: '2026-05-30T09:30:00.000Z', reason: 'x' };

    it('when a pupil is sent home', async () => {
      const { reachedParents } = await service.create({ ...visit, outcome: 'SENT_HOME' }, staff);

      expect(reachedParents).toBe(1);
      expect(fanout.countReachable).toHaveBeenCalledWith('t1', ['p1']);
    });

    it('when a visit already recorded becomes an emergency', async () => {
      prisma.infirmaryVisit.findFirst.mockResolvedValue({ ...visitRow, outcome: 'SENT_HOME' });
      prisma.infirmaryVisit.update.mockResolvedValue(visitRow);
      fanout.countReachable.mockResolvedValueOnce(0);

      const { reachedParents } = await service.update('v1', { outcome: 'EMERGENCY' }, staff);

      expect(reachedParents).toBe(0);
    });

    it('and none when they could not be read: the visit is recorded all the same', async () => {
      prisma.parentStudent.findMany.mockRejectedValueOnce(new Error('The database went away'));

      const saved = await service.create({ ...visit, outcome: 'EMERGENCY' }, staff);

      expect(saved).toMatchObject({ id: 'v1', reachedParents: 0 });
    });

    it('but not when the visit is no news for them', async () => {
      const saved = await service.create({ ...visit, outcome: 'RETURNED_TO_CLASS' }, staff);

      expect(saved).not.toHaveProperty('reachedParents');
      expect(fanout.countReachable).not.toHaveBeenCalled();
    });
  });

  describe('when the outcome of a visit changes', () => {
    const notices = async (from: string, dto: UpdateInfirmaryVisitDto): Promise<string[]> => {
      prisma.infirmaryVisit.findFirst.mockResolvedValueOnce({ ...visitRow, outcome: from });
      prisma.infirmaryVisit.update.mockResolvedValueOnce({ ...visitRow, ...dto });
      await service.update('v1', dto, staff);
      await new Promise((r) => setImmediate(r));
      return fanout.fanoutInfirmaryVisit.mock.calls.map((call) => call[3] as string);
    };

    it.each([
      ['SENT_HOME', 'EMERGENCY'],
      ['RETURNED_TO_CLASS', 'EMERGENCY'],
      ['REFERRED', 'SENT_HOME'],
      ['EMERGENCY', 'SENT_HOME'],
    ] as const)('tells the parents when it goes from %s to %s', async (from, to) => {
      expect(await notices(from, { outcome: to })).toEqual([to]);
    });

    it.each([
      ['EMERGENCY', { outcome: 'EMERGENCY', reason: 'convulsion' }],
      ['SENT_HOME', { reason: 'fièvre' }],
      ['EMERGENCY', { outcome: 'RETURNED_TO_CLASS' }],
    ] as const)('says nothing more when a visit in %s receives %o', async (from, dto) => {
      expect(await notices(from, dto)).toEqual([]);
    });
  });

  it('list as PARENT restricts studentId to owned children', async () => {
    await service.list({}, parent);
    const arg = prisma.infirmaryVisit.findMany.mock.calls[0]![0] as {
      where: { studentId: unknown };
    };
    expect(arg.where.studentId).toEqual({ in: ['s1'] });
  });

  it('getById of a missing visit throws NotFound', async () => {
    prisma.infirmaryVisit.findFirst.mockResolvedValueOnce(null);
    await expect(service.getById('x', staff)).rejects.toBeInstanceOf(NotFoundException);
  });
});
