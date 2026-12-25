import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { SchoolFilesService } from '../attendance/classroom/school-files.service';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { PrismaService } from '../common/prisma/prisma.service';
import { JournalService } from './journal.service';

const admin: AuthenticatedUser = {
  id: 'u1',
  email: 'a@t.test',
  tenantId: 't1',
  role: UserRole.SCHOOL_ADMIN,
};
const parent: AuthenticatedUser = {
  id: 'p1',
  email: 'p@t.test',
  tenantId: 't1',
  role: UserRole.PARENT,
};

function makePrisma() {
  return {
    dailyLogEntry: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      findFirst: vi.fn(),
    },
    parentStudent: { findMany: vi.fn().mockResolvedValue([{ student: { id: 's1' } }]) },
  };
}

describe('JournalService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: JournalService;
  beforeEach(() => {
    prisma = makePrisma();
    service = new JournalService(prisma as unknown as PrismaService, {} as SchoolFilesService);
  });

  it('list as PARENT restricts studentId to owned children', async () => {
    await service.list({ page: 1, pageSize: 50 }, parent);
    expect(prisma.parentStudent.findMany.mock.calls[0]?.[0].where).toEqual({
      tenantId: 't1',
      parentUserId: 'p1',
      student: { deletedAt: null },
    });
    const arg = prisma.dailyLogEntry.findMany.mock.calls[0][0];
    expect(arg.where.studentId).toEqual({ in: ['s1'] });
  });

  it('getById throws TENANT_REQUIRED without a tenant', async () => {
    await expect(service.getById('x', { ...admin, tenantId: null })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('getById of a missing entry throws NotFound', async () => {
    prisma.dailyLogEntry.findFirst.mockResolvedValueOnce(null);
    await expect(service.getById('x', admin)).rejects.toBeInstanceOf(NotFoundException);
  });
});
