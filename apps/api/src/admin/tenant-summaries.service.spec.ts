import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';

import { PrismaService } from '../common/prisma/prisma.service';
import { DomainProvisioningService } from './domain-provisioning.service';
import { SchoolInvitationsService } from './school-invitations.service';
import { TenantSummariesService } from './tenant-summaries.service';

/** What each school shows is covered by school-directors.e2e. */
describe('TenantSummariesService', () => {
  it('leaves the schools of the public demo out of the list', async () => {
    const prisma = {
      tenant: { findMany: vi.fn().mockResolvedValue([]) },
      user: {
        findMany: vi.fn().mockResolvedValue([]),
        groupBy: vi.fn().mockResolvedValue([]),
      },
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        TenantSummariesService,
        { provide: PrismaService, useValue: prisma },
        { provide: SchoolInvitationsService, useValue: { statesOf: () => new Map() } },
        { provide: DomainProvisioningService, useValue: { isEnabled: () => false } },
      ],
    }).compile();

    await expect(moduleRef.get(TenantSummariesService).list()).resolves.toEqual([]);

    expect(prisma.tenant.findMany).toHaveBeenCalledWith({
      where: { deletedAt: null, slug: { not: { startsWith: 'demo-' } } },
      orderBy: { createdAt: 'desc' },
    });
  });
});
