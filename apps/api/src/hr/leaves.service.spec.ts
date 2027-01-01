import { UserRole } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import type { AuditTrailService } from '../common/audit/audit-trail.service';
import type { PrismaService } from '../common/prisma/prisma.service';
import type { HrNotices } from './hr-notices.service';
import { LeavesService } from './leaves.service';

describe('LeavesService', () => {
  // Who asks, answers and cancels is in test/leave-requests.e2e-spec.ts.
  it('lets only the direction answer', async () => {
    const service = new LeavesService(
      {} as PrismaService,
      {} as AuditTrailService,
      {} as HrNotices,
    );
    const teacher = {
      actor: { id: 't', email: 't@school.test', tenantId: 's', role: UserRole.TEACHER },
      meta: {},
    };

    await expect(service.review('l1', { status: 'APPROVED' }, teacher)).rejects.toMatchObject({
      response: { code: 'HR_ADMIN_REQUIRED' },
    });
  });
});
