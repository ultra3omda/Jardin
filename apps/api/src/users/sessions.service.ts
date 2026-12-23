import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { AccountSessionsService } from '../auth/core/account-sessions.service';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService, type AuditActor } from '../common/audit/audit-trail.service';
import { DemoSchoolsService } from '../common/demo/demo-schools.service';
import { PrismaService } from '../common/prisma/prisma.service';

export interface SessionListItem {
  id: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
}

/** Where the sessions of an account are open, for its owner to see and close. */
@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accountSessions: AccountSessionsService,
    private readonly auditTrail: AuditTrailService,
    private readonly demoSchools: DemoSchoolsService,
  ) {}

  /**
   * Returns active sessions for the user — newest first.
   * Excludes revoked + expired tokens. The plaintext / hash is NEVER returned.
   */
  async list(user: AuditActor, meta: RequestMeta): Promise<SessionListItem[]> {
    const rows = await this.prisma.refreshToken.findMany({
      where: {
        ...(await this.whatTheySee(user, meta)),
        revokedAt: null,
        // One line for each browser, even when several of its tokens work.
        replacedByTokenId: null,
        expiresAt: { gt: new Date() },
      },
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
  async revoke(user: AuditActor, sessionId: string, meta: RequestMeta): Promise<void> {
    const listed = await this.prisma.refreshToken.findFirst({
      where: { ...(await this.whatTheySee(user, meta)), id: sessionId },
      select: { id: true, userId: true },
    });
    const event = { action: 'users.session_revoked', resource: 'session', metadata: { sessionId } };
    const wasOpen =
      listed !== null &&
      (await this.accountSessions.close(listed, (tx) =>
        this.auditTrail.record(event, user, meta, tx),
      ));
    if (!wasOpen) throw new NotFoundException({ code: 'SESSION_NOT_FOUND_OR_ALREADY_REVOKED' });
  }

  /**
   * Every session of the account — except in a demo school, whose accounts all
   * the visitors share: there, only those opened from the same place with the
   * same browser. The others tell where somebody else comes from.
   */
  private async whatTheySee(
    { id, tenantId }: AuditActor,
    { ip, userAgent }: RequestMeta,
  ): Promise<Prisma.RefreshTokenWhereInput> {
    const isShared = await this.demoSchools.isDemo(tenantId);
    return isShared ? { userId: id, ip: ip ?? null, userAgent: userAgent ?? null } : { userId: id };
  }
}
