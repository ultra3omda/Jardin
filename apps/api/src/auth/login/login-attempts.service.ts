import { Injectable, Logger } from '@nestjs/common';
import type { Prisma, User } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthTrailService } from '../core/auth-trail.service';
import type { RequestMeta } from '../utils/request-meta.utils';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Wrong passwords one address may send before it has to wait. */
const ADDRESS_LIMIT = { failures: 10, windowMs: 15 * MINUTE_MS };
/** Wrong passwords accepted from everywhere before unusual addresses have to wait. */
const OVERALL_LIMIT = { failures: 50, windowMs: DAY_MS };

const FAILED_ACTION = 'auth.login.failed';
const REFUSED_ACTION = 'auth.login.locked';
/** Only the owner of an account leaves these behind. */
const OWNER_ACTIONS = ['auth.login.success', 'auth.refresh', 'auth.password.reset'];
const USUAL_ADDRESS_MS = 90 * DAY_MS;

/** What somebody tries to sign in to: an account, or an e-mail nobody uses. */
export interface LoginTarget {
  email: string;
  account: Pick<User, 'id' | 'tenantId' | 'lastLoginAt' | 'passwordChangedAt'> | null;
}

/**
 * Limits how many passwords can be tried on an account, without letting anyone
 * shut its owner out: wrong passwords make the address they come from wait. An
 * attack from many addresses makes every address wait, except those the owner
 * is known to use. Signing in or choosing a new password clears the count.
 *
 * E-mails nobody uses follow the same rules, so waiting says nothing about
 * whether an account exists. The count is read from the audit log.
 */
@Injectable()
export class LoginAttemptsService {
  private readonly logger = new Logger(LoginAttemptsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly trail: AuthTrailService,
  ) {}

  /** Fails open: an unreadable audit log must not lock everybody out. */
  async mustWait(target: LoginTarget, ip: string | undefined): Promise<boolean> {
    try {
      const fromHere = await this.countFailures(target, ADDRESS_LIMIT.windowMs, { ip });
      if (fromHere >= ADDRESS_LIMIT.failures) return true;
      const overall = await this.countFailures(target, OVERALL_LIMIT.windowMs);
      return overall >= OVERALL_LIMIT.failures && !(await this.isUsualAddress(target, ip));
    } catch (err) {
      const reason = err instanceof Error ? err.name : 'unknown error';
      this.logger.error(`Login attempts could not be counted: ${reason}`);
      return false;
    }
  }

  async recordFailure({ email, account }: LoginTarget, meta: RequestMeta): Promise<void> {
    await this.trail.record(FAILED_ACTION, {
      userId: account?.id,
      tenantId: account?.tenantId,
      metadata: { email, reason: account ? 'bad-password' : 'not-found' },
      ...meta,
    });
  }

  async recordRefusal({ email, account }: LoginTarget, meta: RequestMeta): Promise<void> {
    await this.trail.record(REFUSED_ACTION, {
      userId: account?.id,
      tenantId: account?.tenantId,
      metadata: { email },
      ...meta,
    });
  }

  private async countFailures(
    { email, account }: LoginTarget,
    windowMs: number,
    from: Pick<Prisma.AuditLogWhereInput, 'ip'> = {},
  ): Promise<number> {
    const since = Math.max(
      Date.now() - windowMs,
      account?.lastLoginAt?.getTime() ?? 0,
      account?.passwordChangedAt?.getTime() ?? 0,
    );
    return this.prisma.auditLog.count({
      where: {
        action: FAILED_ACTION,
        createdAt: { gt: new Date(since) },
        ...(account
          ? { userId: account.id }
          : { userId: null, metadata: { path: ['email'], equals: email } }),
        ...from,
      },
    });
  }

  private async isUsualAddress({ account }: LoginTarget, ip: string | undefined): Promise<boolean> {
    if (!account || !ip) return false;
    const visit = await this.prisma.auditLog.findFirst({
      where: {
        userId: account.id,
        action: { in: OWNER_ACTIONS },
        ip,
        createdAt: { gt: new Date(Date.now() - USUAL_ADDRESS_MS) },
      },
      select: { id: true },
    });
    return visit !== null;
  }
}
