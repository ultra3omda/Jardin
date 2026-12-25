import { Injectable, Logger } from '@nestjs/common';
import type { Prisma, User } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import { AuthTrailService } from '../core/auth-trail.service';
import { USUAL_PLACE_MS } from '../retention/how-long';
import type { RequestMeta } from '../utils/request-meta.utils';
import { FAILED_ACTION, findFailedTries, type FailedTry } from './failed-tries';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Wrong passwords one place may send in a row before it has to wait. */
const IN_A_ROW = { failures: 10, windowMs: 15 * MINUTE_MS };
/** Wrong passwords accepted in a day before the places the owner does not use have to wait. */
const IN_A_DAY = { failures: 50, windowMs: DAY_MS };
/** One place counts for that many of them: alone, it must not shut the owner out elsewhere. */
const SHARE_OF_ONE_PLACE = 10;

const REFUSED_ACTION = 'auth.login.locked';
const SUCCESS_ACTION = 'auth.login.success';
/** Only the owner of an account leaves these behind. */
const OWNER_ACTIONS = [SUCCESS_ACTION, 'auth.refresh', 'auth.password.reset'];

type TriedAccount = Pick<User, 'id' | 'tenantId' | 'passwordChangedAt'>;

/** Who somebody tries to sign in as: the e-mail typed, and the accounts it stands for. */
export interface LoginTarget<Account extends TriedAccount = TriedAccount> {
  email: string;
  accounts: readonly Account[];
}

/** What the owner of an account did that wrong passwords are weighed against. */
interface OwnerTrace {
  newPasswordAt: number;
  /** From the place that tries now. */
  signedInHereAt: number;
  isUsualPlace: boolean;
}

const NOBODY: OwnerTrace = { newPasswordAt: 0, signedInHereAt: 0, isUsualPlace: false };

/**
 * Limits how many passwords can be tried on an e-mail, without letting anyone
 * shut its owner out: wrong passwords make the place they come from wait. An
 * attack from many places makes every place wait, except those the owner is
 * known to use. Signing in starts the count again where it is done, and a new
 * password starts it again everywhere.
 *
 * Tries are counted by the e-mail that was typed, whether or not it has an
 * account and whichever school was named: having to wait says nothing about it.
 * They are weighed for each account apart: anybody may open one with somebody
 * else's e-mail, and what they do there must not make good what they try here.
 * The count is read from the audit log.
 */
@Injectable()
export class LoginAttemptsService {
  private readonly logger = new Logger(LoginAttemptsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly trail: AuthTrailService,
  ) {}

  /**
   * The accounts a password may be tried on now, or null when the place it
   * comes from has to wait. An e-mail nobody uses gives none, or null alike.
   *
   * Fails open: an unreadable audit log must not lock everybody out.
   */
  async findOpen<Account extends TriedAccount>(
    { email, accounts }: LoginTarget<Account>,
    ip: string | undefined,
  ): Promise<readonly Account[] | null> {
    const place = ip ?? null;
    try {
      const failures = await this.findFailures(email, place);
      if (accounts.length === 0) return hasToWait(failures, place, NOBODY) ? null : [];

      const traces = await this.findOwnerTraces(accounts, place);
      const open = accounts.filter((_, index) => !hasToWait(failures, place, traces[index]!));
      return open.length > 0 ? open : null;
    } catch (err) {
      const reason = err instanceof Error ? err.name : 'unknown error';
      this.logger.error(`Login attempts could not be counted: ${reason}`);
      return accounts;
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

  /** No more than {@link hasToWait} compares with: beyond that, it decides the same. */
  private findFailures(email: string, place: string | null): Promise<FailedTry[]> {
    return findFailedTries(this.prisma, {
      email,
      place,
      since: new Date(Date.now() - IN_A_DAY.windowMs),
      here: IN_A_DAY.failures,
      elsewhere: IN_A_DAY.failures,
      perOtherPlace: SHARE_OF_ONE_PLACE,
    });
  }

  /** In the order of the accounts. */
  private async findOwnerTraces(
    accounts: readonly TriedAccount[],
    place: string | null,
  ): Promise<OwnerTrace[]> {
    const visits = await this.prisma.auditLog.groupBy({
      by: ['userId', 'action'],
      where: {
        userId: { in: accounts.map(({ id }) => id) },
        action: { in: OWNER_ACTIONS },
        ip: place,
        createdAt: { gt: new Date(Date.now() - USUAL_PLACE_MS) },
      },
      _max: { createdAt: true },
    });
    return accounts.map(({ id, passwordChangedAt }) => {
      const own = visits.filter(({ userId }) => userId === id);
      const signIn = own.find(({ action }) => action === SUCCESS_ACTION);
      return {
        newPasswordAt: passwordChangedAt?.getTime() ?? 0,
        signedInHereAt: signIn?._max.createdAt?.getTime() ?? 0,
        isUsualPlace: place !== null && own.length > 0,
      };
    });
  }
}

function hasToWait(
  failures: readonly FailedTry[],
  place: string | null,
  owner: OwnerTrace,
): boolean {
  const counted = after(owner.newPasswordAt, failures);
  const here = counted.filter(({ ip }) => ip === place);

  const startOfRow = Math.max(Date.now() - IN_A_ROW.windowMs, owner.signedInHereAt);
  if (after(startOfRow, here).length >= IN_A_ROW.failures) return true;
  if (owner.isUsualPlace) return false;
  return here.length >= IN_A_DAY.failures || countEverywhere(counted) >= IN_A_DAY.failures;
}

function after(time: number, failures: readonly FailedTry[]): FailedTry[] {
  return failures.filter(({ createdAt }) => createdAt.getTime() > time);
}

function countEverywhere(failures: readonly FailedTry[]): number {
  const places = new Map<string | null, number>();
  for (const { ip } of failures) places.set(ip, (places.get(ip) ?? 0) + 1);
  return [...places.values()].reduce((sum, own) => sum + Math.min(own, SHARE_OF_ONE_PLACE), 0);
}
