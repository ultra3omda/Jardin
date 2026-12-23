import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { BulletinDraftsService } from './bulletin-drafts.service';
import { BulletinIssuerService } from './bulletin-issuer.service';
import type { BulletinPrinterService } from './bulletin-printer.service';
import { BulletinsService } from './bulletins.service';

const adminUser = {
  id: 'u_admin', tenantId: 't_demo', role: 'SCHOOL_ADMIN', email: 'admin@demo.tn',
} as AuthenticatedUser;

function buildPrismaMock() {
  return {
    student: { findMany: vi.fn().mockResolvedValue([]) },
    gradePeriod: { findFirst: vi.fn() },
    tenant: { findUnique: vi.fn() },
    evaluation: { findMany: vi.fn().mockResolvedValue([]) },
    bulletin: { findFirst: vi.fn() },
    parentStudent: { findFirst: vi.fn(), findMany: vi.fn() },
  };
}

const parentUser = {
  id: 'u_par', tenantId: 't_demo', role: 'PARENT', email: 'parent@demo.tn',
} as AuthenticatedUser;

describe('BulletinsService', () => {
  let prisma: ReturnType<typeof buildPrismaMock>;
  let service: BulletinsService;

  beforeEach(() => {
    prisma = buildPrismaMock();
    service = new BulletinsService(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prisma as any,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      new BulletinDraftsService(prisma as any),
      { issue: vi.fn() } as unknown as BulletinIssuerService,
      {} as BulletinPrinterService,
    );
  });

  it('throws when student not in tenant', async () => {
    prisma.gradePeriod.findFirst.mockResolvedValue({ id: 'p1', name: 'T1', schoolYear: '2025-2026' });
    await expect(service.generate({ studentId: 'st1', gradePeriodId: 'p1' }, adminUser))
      .rejects.toBeInstanceOf(NotFoundException);
  });

  it('throws when period not found', async () => {
    prisma.gradePeriod.findFirst.mockResolvedValue(null);
    await expect(service.generate({ studentId: 'st1', gradePeriodId: 'p_missing' }, adminUser))
      .rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects when tenantId is missing', async () => {
    const noTenant = { ...adminUser, tenantId: null } as AuthenticatedUser;
    await expect(service.generate({ studentId: 'st1', gradePeriodId: 'p1' }, noTenant))
      .rejects.toBeInstanceOf(ForbiddenException);
  });

  it('getLatest: a parent can read the bulletin of their own child', async () => {
    prisma.parentStudent.findFirst.mockResolvedValue({ id: 'ps1' });
    prisma.bulletin.findFirst.mockResolvedValue({
      id: 'b1', studentId: 'st1', gradePeriodId: 'p1',
      generatedAt: new Date(), generatedById: 'u_admin', pdfUrl: null,
    });
    const res = await service.getLatest('st1', 'p1', parentUser);
    expect(res?.id).toBe('b1');
  });

  it('getLatest: a parent cannot read a bulletin of a child that is not theirs', async () => {
    prisma.parentStudent.findFirst.mockResolvedValue(null);
    await expect(service.getLatest('st_other', 'p1', parentUser))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.bulletin.findFirst).not.toHaveBeenCalled();
  });

  it('getPdf: a parent cannot download a PDF for a child that is not theirs', async () => {
    prisma.parentStudent.findFirst.mockResolvedValue(null);
    await expect(service.getPdf({ studentId: 'st_other', gradePeriodId: 'p1' }, parentUser))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.bulletin.findFirst).not.toHaveBeenCalled();
  });

  it('listForMyChildren: returns [] when the parent has no children', async () => {
    prisma.parentStudent.findMany.mockResolvedValue([]);
    expect(await service.listForMyChildren(parentUser)).toEqual([]);
  });
});
