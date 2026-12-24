import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { AuditTrailService } from '../common/audit/audit-trail.service';
import { SubjectsService } from './subjects.service';

const adminUser: AuthenticatedUser = {
  id: 'u_admin',
  tenantId: 't_demo',
  role: 'SCHOOL_ADMIN',
  email: 'admin@demo.tn',
} as AuthenticatedUser;

const maths = {
  id: 's1', tenantId: 't_demo', name: 'Math', code: null,
  emoji: null, coefficient: 1, levels: [],
  createdAt: new Date(), updatedAt: new Date(), deletedAt: null,
  _count: { evaluations: 0, homeworks: 0 },
};

function buildPrismaMock() {
  return {
    subject: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn().mockResolvedValue(null),
      update: vi.fn(),
    },
  };
}

describe('SubjectsService', () => {
  let prisma: ReturnType<typeof buildPrismaMock>;
  let service: SubjectsService;

  beforeEach(() => {
    prisma = buildPrismaMock();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    service = new SubjectsService(prisma as any, { record: vi.fn() } as unknown as AuditTrailService);
  });

  it('rejects creation when tenantId is missing', async () => {
    const noTenant = { ...adminUser, tenantId: null } as AuthenticatedUser;
    await expect(service.create({ name: 'Math' }, noTenant)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('creates a subject scoped to tenant', async () => {
    prisma.subject.create.mockResolvedValue(maths);
    const res = await service.create({ name: 'Math' }, adminUser);
    expect(res.id).toBe('s1');
    expect(res.name).toBe('Math');
    expect(prisma.subject.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ tenantId: 't_demo', name: 'Math' }),
    }));
  });

  it('maps Prisma unique-violation to SUBJECT_ALREADY_EXISTS', async () => {
    prisma.subject.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: '5' }),
    );
    await expect(service.create({ name: 'Math' }, adminUser)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('lists only non-deleted subjects for the tenant', async () => {
    prisma.subject.findMany.mockResolvedValue([maths]);
    const res = await service.list(adminUser);
    expect(res.total).toBe(1);
    expect(prisma.subject.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: 't_demo', deletedAt: null }),
    }));
  });

  it('throws NotFound when deleting an unknown subject', async () => {
    await expect(service.remove('s_missing', adminUser)).rejects.toBeInstanceOf(NotFoundException);
  });
});
