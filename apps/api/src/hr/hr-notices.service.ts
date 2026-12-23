import { Injectable, Logger } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { errorKind } from '../common/logger/error-kind';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { NotificationType } from '../notifications/dto/notification.dto';
import { NotificationsService } from '../notifications/notifications.service';
import type { HrNotice } from './hr-notice-texts';

/**
 * Tells people what happened to their leave or their pay. Both return at once: nobody is told
 * before the change is kept, and a notice that fails does not undo it.
 */
@Injectable()
export class HrNotices {
  private readonly logger = new Logger(HrNotices.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly tenantContext: TenantContextService,
  ) {}

  tell(tenantId: string, userId: string, notice: HrNotice): void {
    this.tenantContext.runDetached(() => this.send(tenantId, [userId], notice));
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
      await this.send(
        tenantId,
        directors.map(({ id }) => id),
        notice,
      );
    });
  }

  private async send(tenantId: string, userIds: string[], notice: HrNotice): Promise<void> {
    for (const userId of userIds) {
      await this.notifications
        .create(tenantId, { userId, type: NotificationType.SYSTEM, ...notice })
        .catch((err: unknown) => {
          this.logger.error(`Notice failed for userId=${userId}: ${errorKind(err)}`);
        });
    }
  }
}
