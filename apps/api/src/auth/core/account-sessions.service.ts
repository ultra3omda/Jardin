import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma, User } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { parseDurationMs } from '../utils/duration.utils';
import type { RequestMeta } from '../utils/request-meta.utils';
import { generateRefreshToken, hashRefreshToken } from '../utils/token.utils';
import { LiveConnectionsService } from './live-connections.service';

const DEFAULT_REFRESH_LIFE = '30d';

export interface OpenedSession {
  /** Id of the stored row; the plaintext itself is never stored. */
  id: string;
  refreshToken: string;
}

interface ChainEnd {
  id: string;
  revokedAt: Date | null;
}

/**
 * Sessions of an account. A session is a chain of refresh tokens: every refresh
 * replaces the current token by the next one, and only the last is usable.
 *
 * The account row is the lock that keeps refreshing and closing apart. A
 * refresh holds it shared ({@link holdAccount}); whatever closes sessions holds
 * it exclusively. Otherwise a refresh running at the same moment could hand out
 * a token that "close every session" never saw.
 */
@Injectable()
export class AccountSessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly liveConnections: LiveConnectionsService,
    private readonly tenantContext: TenantContextService,
  ) {}

  /** Issues the first token of a new session, or the next one of a session. */
  async open(
    db: Prisma.TransactionClient,
    owner: Pick<User, 'id' | 'tenantId'>,
    meta: RequestMeta,
  ): Promise<OpenedSession> {
    const refreshToken = generateRefreshToken();
    const id = createId();
    const lifeMs = parseDurationMs(
      this.config.get<string>('jwt.refreshExpiresIn', DEFAULT_REFRESH_LIFE),
    );
    await db.refreshToken.create({
      data: {
        id,
        tenantId: owner.tenantId,
        userId: owner.id,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: new Date(Date.now() + lifeMs),
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
    });
    return { id, refreshToken };
  }

  /**
   * Closes one session, given any token of its chain: the one we were handed
   * may have been replaced since.
   *
   * The open pages of every device are hung up on, since nothing tells whose
   * session they belong to. Those still signed in connect again by themselves.
   *
   * @param trace written together with the closing: neither happens alone.
   * @returns whether the session was still open.
   */
  async close(
    token: { id: string; userId: string },
    trace: (tx: Prisma.TransactionClient) => Promise<void> = () => Promise.resolve(),
  ): Promise<boolean> {
    const wasOpen = await this.prisma.$transaction(async (tx) => {
      await this.lockAccount(tx, token.userId);
      const current = await this.findChainEnd(tx, token.id);
      if (!current || current.revokedAt) return false;
      await tx.refreshToken.update({
        where: { id: current.id },
        data: { revokedAt: new Date() },
      });
      await trace(tx);
      return true;
    });
    if (wasOpen) this.hangUpOn(token.userId);
    return wasOpen;
  }

  /** Closes every session of an account. */
  async closeAll(userId: string): Promise<void> {
    await this.closeAllWith(userId, () => Promise.resolve());
  }

  /**
   * Closes every session of an account in the same transaction as `change` —
   * the new password, the removal… — so that neither happens without the other.
   * `change` receives the moment the sessions are closed at.
   *
   * The phone is forgotten too: signed out, it must stop displaying news about
   * the children. It registers again when somebody signs in on it.
   */
  async closeAllWith<T>(
    userId: string,
    change: (tx: Prisma.TransactionClient, closedAt: Date) => Promise<T>,
  ): Promise<T> {
    const closedAt = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      await this.lockAccount(tx, userId);
      const changed = await change(tx, closedAt);
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: closedAt },
      });
      await tx.user.update({ where: { id: userId }, data: { expoPushToken: null } });
      return changed;
    });
    this.hangUpOn(userId);
    return result;
  }

  /** Keeps the account from being closed until the transaction ends. */
  async holdAccount(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    await tx.$queryRaw`SELECT 1 FROM "users" WHERE "id" = ${userId} FOR SHARE`;
  }

  /** The token a session currently goes on with: the last of its chain. */
  async findChainEnd(tx: Prisma.TransactionClient, tokenId: string): Promise<ChainEnd | null> {
    const ends = await tx.$queryRaw<ChainEnd[]>`
      WITH RECURSIVE "chain" AS (
        SELECT "id", "replacedByTokenId", "revokedAt"
        FROM "refresh_tokens"
        WHERE "id" = ${tokenId}
        UNION
        SELECT "next"."id", "next"."replacedByTokenId", "next"."revokedAt"
        FROM "refresh_tokens" AS "next"
        JOIN "chain" ON "next"."id" = "chain"."replacedByTokenId"
      )
      SELECT "id", "revokedAt" FROM "chain" WHERE "replacedByTokenId" IS NULL`;
    return ends[0] ?? null;
  }

  /** Only once the change is committed: a page connecting again must see it. */
  private hangUpOn(userId: string): void {
    this.tenantContext.runDetached(async () => this.liveConnections.hangUpOn(userId));
  }

  private async lockAccount(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    await tx.$queryRaw`SELECT 1 FROM "users" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
  }
}
