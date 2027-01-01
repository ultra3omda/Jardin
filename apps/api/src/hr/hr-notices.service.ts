import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import type { NoticeOf } from '../notifications/delivery/notice';
import { NoticeDeliveryService } from '../notifications/delivery/notice-delivery.service';

type HrNotice = NoticeOf<'leave' | 'payslip' | 'staff-account-closed'>;

/**
 * Tells people what happened in the staff file. Both return at once: nobody is told before the
 * change is kept, and a notice that fails does not undo it.
 */
@Injectable()
export class HrNotices {
  constructor(
    private readonly prisma: PrismaService,
    private readonly delivery: NoticeDeliveryService,
    private readonly tenantContext: TenantContextService,
  ) {}

  tell(tenantId: string, userId: string, notice: HrNotice): void {
    this.tenantContext.runDetached(() => this.delivery.tell(tenantId, userId, notice));
  }

  /** Tells those who run the school, except the one who already knows. */
  tellDirection(tenantId: string, author: { id: string }, notice: HrNotice): void {
    this.tenantContext.runDetached(async () => {
      const directors = await this.prisma.user.findMany({
        where: {
          tenantId,
          role: UserRole.SCHOOL_ADMIN,
          deletedAt: null,
          id: { not: author.id },
        },
        select: { id: true },
      });
      for (const { id } of directors) await this.delivery.tell(tenantId, id, notice);
    });
  }
}
