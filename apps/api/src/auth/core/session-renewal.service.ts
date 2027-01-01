import { Injectable } from '@nestjs/common';
import { Prisma, type RefreshToken, type Tenant, type User } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import type { RequestMeta } from '../utils/request-meta.utils';
import { hashRefreshToken } from '../utils/token.utils';
import { AccountSessionsService, type OpenToken } from './account-sessions.service';

/**
 * How long a token that has just been replaced still works. When two requests
 * refresh together (two tabs, server and browser), the second one presents the
 * token the first has just replaced; without this window it would look stolen
 * and sign the person out. See IETF OAuth 2.1 §6.1, Auth0/Okta best practices.
 */
const GRACE_WINDOW_MS = 30_000;

export type SessionOwner = User & { tenant: Tenant | null };

type StoredToken = RefreshToken & { user: SessionOwner };

/** Why a refresh token was turned down. */
export enum RefusalReason {
  Unknown = 'unknown',
  Expired = 'expired',
  /** The person, or their whole school, was removed. */
  AccountClosed = 'account-closed',
  /** Its owner closed the session: logout, revocation, new password. */
  SessionClosed = 'session-closed',
  /** Already replaced, while the session goes on elsewhere: it was copied. */
  Stolen = 'stolen',
}

export interface RenewedSession {
  owner: SessionOwner;
  refreshToken: string;
  /** Set when a late request used the token its sibling had just replaced. */
  isWithinGrace: boolean;
  presentedTokenId: string;
}

export interface RefusedSession {
  refused: RefusalReason;
  token?: Pick<StoredToken, 'id' | 'userId' | 'tenantId'>;
}

/** Exchanges a refresh token for the next one, and tells a late tab from a thief. */
@Injectable()
export class SessionRenewalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: AccountSessionsService,
  ) {}

  async renew(refreshToken: string, meta: RequestMeta): Promise<RenewedSession | RefusedSession> {
    const presented = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(refreshToken) },
      select: { id: true, userId: true },
    });
    if (!presented) return { refused: RefusalReason.Unknown };

    const result = await this.prisma.$transaction(async (tx) => {
      await this.sessions.lockAccount(tx, presented.userId);
      // Read once more: another request may have used it while this one waited.
      const token = await tx.refreshToken.findUnique({
        where: { id: presented.id },
        include: { user: { include: { tenant: true } } },
      });
      return token ? this.exchange(tx, token, meta) : { refused: RefusalReason.Unknown };
    });

    // Outside the transaction above: closing waits for the account it holds.
    if ('refused' in result && this.mustCloseEverything(result.refused)) {
      await this.sessions.closeAll(presented.userId);
    }
    return result;
  }

  private async exchange(
    tx: Prisma.TransactionClient,
    token: StoredToken,
    meta: RequestMeta,
  ): Promise<RenewedSession | RefusedSession> {
    const open = await this.sessions.findOpenTokens(tx, token.id);
    const refusal = refusalOf(token, open);
    const isAnswerLost =
      refusal === RefusalReason.Stolen && (await this.neverAnswered(tx, token, open, meta));
    if (refusal && !isAnswerLost) return { refused: refusal, token };

    const next = await this.sessions.open(tx, token.user, meta);
    const isWithinGrace = token.revokedAt !== null && !isAnswerLost;
    if (isAnswerLost) {
      await this.strikeOut(tx, open);
      await this.useUp(tx, [token]);
    } else if (!isWithinGrace) {
      // The device shows which one it kept: those given together with it go too.
      await this.useUp(tx, [token, ...open]);
    }
    const last = isAnswerLost ? token : (open.find(isLast) ?? token);
    await tx.refreshToken.update({
      where: { id: last.id },
      data: { replacedByTokenId: next.id },
    });
    return {
      owner: token.user,
      refreshToken: next.refreshToken,
      isWithinGrace,
      presentedTokenId: token.id,
    };
  }

  /**
   * Whether what was given for this token never reached the device: a phone in a
   * tunnel, a laptop closed at the wrong moment. Nobody used any of it, and the
   * device comes back, sometimes days later, with the token it still holds. Only
   * the browser or phone that had asked for it is believed.
   */
  private async neverAnswered(
    tx: Prisma.TransactionClient,
    token: StoredToken,
    open: readonly OpenToken[],
    { userAgent = null }: { userAgent?: string | null },
  ): Promise<boolean> {
    if (open.some((answer) => answer.userAgent !== userAgent)) return false;
    // The last use of the session must be the one this token made. Those used up
    // together, by whichever the device had kept, bear the same date.
    const lastUsed = await tx.refreshToken.findFirst({
      where: { replacedByTokenId: { in: open.map(({ id }) => id) }, revokedAt: { not: null } },
      select: { revokedAt: true },
    });
    return lastUsed?.revokedAt?.getTime() === token.revokedAt?.getTime();
  }

  private async useUp(
    tx: Prisma.TransactionClient,
    tokens: ReadonlyArray<{ id: string }>,
  ): Promise<void> {
    await tx.refreshToken.updateMany({
      where: { id: { in: tokens.map(({ id }) => id) } },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * Closes tokens that were lost on the way, as of their creation: they were
   * never good for anything, so whoever turns up with one did not get it from us.
   */
  private async strikeOut(tx: Prisma.TransactionClient, lost: readonly OpenToken[]): Promise<void> {
    const ids = Prisma.join(lost.map(({ id }) => id));
    await tx.$executeRaw`
      UPDATE "refresh_tokens" SET "revokedAt" = "createdAt" WHERE "id" IN (${ids})`;
  }

  private mustCloseEverything(reason: RefusalReason): boolean {
    return reason === RefusalReason.Stolen || reason === RefusalReason.AccountClosed;
  }
}

/** @param open the tokens its session can still go on with. */
function refusalOf(token: StoredToken, open: readonly OpenToken[]): RefusalReason | null {
  const { deletedAt, hasAccess, tenant } = token.user;
  if (deletedAt || !hasAccess || tenant?.deletedAt) return RefusalReason.AccountClosed;
  if (token.expiresAt < new Date()) return RefusalReason.Expired;
  if (!token.revokedAt) return null;
  if (isStruckOut(token)) return RefusalReason.Stolen;

  // The session may go on under a later token. If it is closed there is nothing
  // left to protect: an old device replaying its token is not a reason to sign
  // its owner out of the sessions opened since.
  if (open.length === 0) return RefusalReason.SessionClosed;

  const replacedForMs = Date.now() - token.revokedAt.getTime();
  return replacedForMs < GRACE_WINDOW_MS ? null : RefusalReason.Stolen;
}

function isLast({ replacedByTokenId }: OpenToken): boolean {
  return replacedByTokenId === null;
}

/** See {@link SessionRenewalService.strikeOut}. */
function isStruckOut({ createdAt, revokedAt }: StoredToken): boolean {
  return revokedAt?.getTime() === createdAt.getTime();
}
