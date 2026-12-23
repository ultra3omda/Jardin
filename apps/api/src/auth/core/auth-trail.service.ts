import { Injectable, Logger } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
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

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  /**
   * Written apart from the transaction of the request, which a refusal rolls
   * back: a refusal is precisely what must leave a trace.
   *
   * Never throws: nobody is refused because their trace could not be written.
   */
  async record(action: string, entry: TrailEntry): Promise<void> {
    try {
      await this.apartFromRequest(() =>
        this.prisma.auditLog.create({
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
        }),
      );
    } catch (err) {
      const reason = err instanceof Error ? err.name : 'unknown error';
      this.logger.error(`Failed to write audit log for action=${action}: ${reason}`);
    }
  }

  private async apartFromRequest(write: () => Promise<unknown>): Promise<void> {
    const context = this.tenantContext.get();
    // Awaited inside: a Prisma query only starts once somebody waits for it.
    const start = async (): Promise<void> => {
      await write();
    };
    if (!context) return start();
    return this.tenantContext.run({ ...context, rlsTx: undefined, afterCommit: undefined }, start);
  }
}
