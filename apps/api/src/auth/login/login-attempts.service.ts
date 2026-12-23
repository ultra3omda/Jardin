import { Injectable, Logger } from '@nestjs/common';
import type { Prisma, User } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthTrailService } from '../core/auth-trail.service';
import type { RequestMeta } from '../utils/request-meta.utils';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Wrong passwords one place may send in a row before it has to wait. */
const PLACE_LIMIT = { failures: 10, windowMs: 15 * MINUTE_MS };
/** Wrong passwords accepted from everywhere before unusual places have to wait. */
const OVERALL_LIMIT = { failures: 50, windowMs: DAY_MS };

const FAILED_ACTION = 'auth.login.failed';
const REFUSED_ACTION = 'auth.login.locked';
const SUCCESS_ACTION = 'auth.login.success';
/** Only the owner of an account leaves these behind. */
const OWNER_ACTIONS = [SUCCESS_ACTION, 'auth.refresh', 'auth.password.reset'];
const USUAL_PLACE_MS = 90 * DAY_MS;

/** Who somebody tries to sign in as: the e-mail typed, and the accounts it stands for. */
export interface LoginTarget {
  email: string;
  accounts: readonly Pick<User, 'id' | 'tenantId' | 'passwordChangedAt'>[];
}

/**
 * Limits how many passwords can be tried on an e-mail, without letting anyone
 * shut its owner out: wrong passwords make the place they come from wait. An
 * attack from many places makes every place wait, except those the owner is
 * known to use. Signing in starts the count again where it is done, and a new
 * password starts it again everywhere.
 *
 * Tries are counted by the e-mail that was typed, whether or not it has an
 * account and whichever school was named: having to wait says nothing about it.
 * The count is read from the audit log.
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
      if (await this.hasOnlyFailedFrom(ip, target)) return true;
      const isUnderAttack = (await this.countFailures(target)) >= OVERALL_LIMIT.failures;
      return isUnderAttack && !(await this.isUsualPlace(target, ip));
    } catch (err) {
      const reason = err instanceof Error ? err.name : 'unknown error';
      this.logger.error(`Login attempts could not be counted: ${reason}`);
      return false;
    }
  }

  async recordFailure(target: LoginTarget, meta: RequestMeta): Promise<void> {
    const reason = target.accounts.length > 0 ? 'bad-password' : 'not-found';
    await this.record(FAILED_ACTION, target, meta, { reason });
  }

  async recordRefusal(target: LoginTarget, meta: RequestMeta): Promise<void> {
    await this.record(REFUSED_ACTION, target, meta);
  }

  /** One line per try: one per account would tell how many schools know the e-mail. */
  private async record(
    action: string,
    { email, accounts }: LoginTarget,
    meta: RequestMeta,
    details: Prisma.InputJsonObject = {},
  ): Promise<void> {
    await this.trail.record(action, {
      userId: accounts[0]?.id,
      tenantId: accounts[0]?.tenantId,
      metadata: { email, ...details, ...(accounts.length > 1 && { accounts: accounts.length }) },
      ...meta,
    });
  }

  private async hasOnlyFailedFrom(ip: string | undefined, target: LoginTarget): Promise<boolean> {
    const tries = await this.prisma.auditLog.findMany({
      where: {
        ip,
        createdAt: { gt: startOfCount(target, PLACE_LIMIT.windowMs) },
        OR: [
          failuresOn(target.email),
          { action: SUCCESS_ACTION, userId: { in: target.accounts.map(({ id }) => id) } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: PLACE_LIMIT.failures,
      select: { action: true },
    });
    return (
      tries.length === PLACE_LIMIT.failures && tries.every(({ action }) => action === FAILED_ACTION)
    );
  }

  private countFailures(target: LoginTarget): Promise<number> {
    return this.prisma.auditLog.count({
      where: {
        ...failuresOn(target.email),
        createdAt: { gt: startOfCount(target, OVERALL_LIMIT.windowMs) },
      },
    });
  }

  private async isUsualPlace({ accounts }: LoginTarget, ip: string | undefined): Promise<boolean> {
    if (accounts.length === 0 || !ip) return false;
    const visit = await this.prisma.auditLog.findFirst({
      where: {
        userId: { in: accounts.map(({ id }) => id) },
        action: { in: OWNER_ACTIONS },
        ip,
        createdAt: { gt: new Date(Date.now() - USUAL_PLACE_MS) },
      },
      select: { id: true },
    });
    return visit !== null;
  }
}

function failuresOn(email: string): Prisma.AuditLogWhereInput {
  return { action: FAILED_ACTION, metadata: { path: ['email'], equals: email } };
}

function startOfCount({ accounts }: LoginTarget, windowMs: number): Date {
  const passwordChanges = accounts.map(
    ({ passwordChangedAt }) => passwordChangedAt?.getTime() ?? 0,
  );
  return new Date(Math.max(Date.now() - windowMs, ...passwordChanges));
}
