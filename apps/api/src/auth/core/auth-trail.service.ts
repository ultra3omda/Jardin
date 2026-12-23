import { Injectable, Logger } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import type { RequestMeta } from '../utils/request-meta.utils';

export interface TrailEntry extends RequestMeta {
  userId?: string | null;
  tenantId?: string | null;
  metadata?: Prisma.InputJsonObject;
}

/** Records what happens to accounts and sessions in the audit log. */
@Injectable()
export class AuthTrailService {
  private readonly logger = new Logger(AuthTrailService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Never throws: nobody is refused because their trace could not be written. */
  async record(action: string, entry: TrailEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          id: createId(),
          action,
          resource: 'auth',
          tenantId: entry.tenantId ?? null,
          userId: entry.userId ?? null,
          metadata: entry.metadata,
          ip: entry.ip,
          userAgent: entry.userAgent,
        },
      });
    } catch (err) {
      const reason = err instanceof Error ? err.name : 'unknown error';
      this.logger.error(`Failed to write audit log for action=${action}: ${reason}`);
    }
  }
}
