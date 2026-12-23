import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';

import { AccountSessionsService } from '../auth/core/account-sessions.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type { RequestMeta } from '../auth/utils/request-meta.utils';

export interface SessionListItem {
  id: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
}

@Injectable()
export class SessionsService {
  private readonly logger = new Logger(SessionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly accountSessions: AccountSessionsService,
  ) {}

  /**
   * Returns active sessions for the user — newest first.
   * Excludes revoked + expired tokens. The plaintext / hash is NEVER returned.
   */
  async list(userId: string): Promise<SessionListItem[]> {
    const now = new Date();
    const rows = await this.prisma.refreshToken.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, ip: true, userAgent: true, createdAt: true, expiresAt: true },
    });
    return rows.map((r) => ({
      id: r.id,
      ip: r.ip,
      userAgent: r.userAgent,
      createdAt: r.createdAt.toISOString(),
      expiresAt: r.expiresAt.toISOString(),
    }));
  }

  /**
   * Revoke a specific session. The lookup is scoped by userId so a user can
   * never revoke another user's session (defense-in-depth on top of the tenant
   * extension). The session may have been renewed since the list was loaded:
   * it is its current token that gets revoked.
   */
  async revoke(userId: string, sessionId: string, meta: RequestMeta): Promise<void> {
    const listed = await this.prisma.refreshToken.findFirst({
      where: { id: sessionId, userId },
      select: { id: true, userId: true },
    });
    if (!listed || !(await this.accountSessions.close(listed))) {
      throw new NotFoundException({ code: 'SESSION_NOT_FOUND_OR_ALREADY_REVOKED' });
    }
    await this.writeAudit('users.session_revoked', { userId, metadata: { sessionId }, ...meta });
  }

  private async writeAudit(
    action: string,
    opts: { userId: string; metadata?: object } & RequestMeta,
  ): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          id: createId(),
          action,
          resource: 'session',
          tenantId: null,
          userId: opts.userId,
          metadata: (opts.metadata ?? undefined) as object | undefined,
          ip: opts.ip,
          userAgent: opts.userAgent,
        },
      });
    } catch (err) {
      this.logger.error(`Failed to write audit log for action=${action}: ${String(err)}`);
    }
  }
}
