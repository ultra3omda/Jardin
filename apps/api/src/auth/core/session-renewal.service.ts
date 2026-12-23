import { Injectable } from '@nestjs/common';
import type { Prisma, RefreshToken, Tenant, User } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import type { RequestMeta } from '../utils/request-meta.utils';
import { hashRefreshToken } from '../utils/token.utils';
import { AccountSessionsService } from './account-sessions.service';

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
      await this.sessions.holdAccount(tx, presented.userId);
      const token = await this.lockToken(tx, presented.id);
      return token ? this.exchange(tx, token, meta) : { refused: RefusalReason.Unknown };
    });

    // Outside the transaction above: closing needs the account for itself, and
    // two requests replaying the same token would wait for each other forever.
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
    const refusal = await this.findRefusal(tx, token);
    const lost =
      refusal === RefusalReason.Stolen ? await this.findLostAnswer(tx, token, meta) : null;
    if (refusal && !lost) return { refused: refusal, token };

    const next = await this.sessions.open(tx, token.user, meta);
    const isWithinGrace = token.revokedAt !== null && !lost;
    if (lost) await this.strikeOut(tx, lost);
    if (!isWithinGrace) {
      await tx.refreshToken.update({
        where: { id: token.id },
        data: { revokedAt: new Date(), replacedByTokenId: next.id },
      });
    }
    return {
      owner: token.user,
      refreshToken: next.refreshToken,
      isWithinGrace,
      presentedTokenId: token.id,
    };
  }

  private async findRefusal(
    tx: Prisma.TransactionClient,
    token: StoredToken,
  ): Promise<RefusalReason | null> {
    if (token.user.deletedAt || token.user.tenant?.deletedAt) return RefusalReason.AccountClosed;
    if (token.expiresAt < new Date()) return RefusalReason.Expired;
    if (!token.revokedAt) return null;
    if (isStruckOut(token)) return RefusalReason.Stolen;

    // The session may go on under a later token. If that one is closed too there
    // is nothing left to protect: an old device replaying its token is not a
    // reason to sign its owner out of the sessions opened since.
    const current = await this.sessions.findChainEnd(tx, token.id);
    if (!current || current.revokedAt) return RefusalReason.SessionClosed;

    const replacedForMs = Date.now() - token.revokedAt.getTime();
    return replacedForMs < GRACE_WINDOW_MS ? null : RefusalReason.Stolen;
  }

  /**
   * The token that replaced this one, when it never reached the device: a phone
   * in a tunnel, a laptop closed at the wrong moment. Nobody used it, and the
   * device comes back, sometimes days later, with the one it still holds. Only
   * the browser or phone that had asked for it is believed.
   */
  private async findLostAnswer(
    tx: Prisma.TransactionClient,
    { replacedByTokenId }: StoredToken,
    { userAgent = null }: { userAgent?: string | null },
  ): Promise<StoredToken | null> {
    if (!replacedByTokenId) return null;
    const next = await this.lockToken(tx, replacedByTokenId);
    return next?.revokedAt === null && next.userAgent === userAgent ? next : null;
  }

  /**
   * Closes a token that was lost on the way, as of its creation: it was never
   * good for anything, so whoever turns up with it did not get it from us.
   */
  private async strikeOut(tx: Prisma.TransactionClient, lost: StoredToken): Promise<void> {
    await tx.refreshToken.update({
      where: { id: lost.id },
      data: { revokedAt: lost.createdAt },
    });
  }

  private mustCloseEverything(reason: RefusalReason): boolean {
    return reason === RefusalReason.Stolen || reason === RefusalReason.AccountClosed;
  }

  /** Makes requests presenting the same token take turns, and reads it fresh. */
  private async lockToken(tx: Prisma.TransactionClient, id: string): Promise<StoredToken | null> {
    await tx.$queryRaw`SELECT 1 FROM "refresh_tokens" WHERE "id" = ${id} FOR UPDATE`;
    return tx.refreshToken.findUnique({
      where: { id },
      include: { user: { include: { tenant: true } } },
    });
  }
}

/** See {@link SessionRenewalService.strikeOut}. */
function isStruckOut({ createdAt, revokedAt }: StoredToken): boolean {
  return revokedAt?.getTime() === createdAt.getTime();
}
