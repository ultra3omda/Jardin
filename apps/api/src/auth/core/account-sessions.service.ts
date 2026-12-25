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

/** A token that still works. */
export interface OpenToken {
  id: string;
  replacedByTokenId: string | null;
  userAgent: string | null;
}

/**
 * Sessions of an account. A session is a chain of refresh tokens, in the order
 * they were given: every refresh uses up the current token and adds the next.
 *
 * Usually only the last one works. When several pages refresh together with the
 * same token, each gets its own, and all of them work until one is used: the
 * browser keeps only one, and nothing tells which.
 *
 * The account row is the lock ({@link lockAccount}) of whatever refreshes or
 * closes. Otherwise a refresh running at the same moment could hand out a token
 * that "close every session" never saw.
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
   * may have been replaced since, or be only one of those that work.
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
      const open = await this.findOpenTokens(tx, token.id);
      if (open.length === 0) return false;
      await tx.refreshToken.updateMany({
        where: { id: { in: open.map(({ id }) => id) } },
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
      // Lost tokens too, dated as of their creation until now: with nothing left to
      // protect, whoever holds one must not go on signing the owner out.
      await tx.$executeRaw`
        UPDATE "refresh_tokens" SET "revokedAt" = ${closedAt}
        WHERE "userId" = ${userId} AND ("revokedAt" IS NULL OR "revokedAt" = "createdAt")`;
      await tx.user.update({ where: { id: userId }, data: { expoPushToken: null } });
      return changed;
    });
    this.hangUpOn(userId);
    return result;
  }

  /** One at a time, until the transaction ends, among those that touch its sessions. */
  async lockAccount(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    await tx.$queryRaw`SELECT 1 FROM "users" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
  }

  /**
   * The tokens a session can go on with, given any token of its chain: the last
   * one, and those just before it that nobody used. None once it is closed.
   */
  async findOpenTokens(tx: Prisma.TransactionClient, tokenId: string): Promise<OpenToken[]> {
    return tx.$queryRaw<OpenToken[]>`
      WITH RECURSIVE "later" AS (
        SELECT "id", "replacedByTokenId", "revokedAt"
        FROM "refresh_tokens"
        WHERE "id" = ${tokenId}
        UNION
        SELECT "next"."id", "next"."replacedByTokenId", "next"."revokedAt"
        FROM "refresh_tokens" AS "next"
        JOIN "later" ON "next"."id" = "later"."replacedByTokenId"
      ), "open" AS (
        SELECT "id" FROM "later" WHERE "replacedByTokenId" IS NULL AND "revokedAt" IS NULL
        UNION
        SELECT "previous"."id"
        FROM "refresh_tokens" AS "previous"
        JOIN "open" ON "previous"."replacedByTokenId" = "open"."id"
        WHERE "previous"."revokedAt" IS NULL
      )
      SELECT "id", "replacedByTokenId", "userAgent"
      FROM "refresh_tokens"
      WHERE "id" IN (SELECT "id" FROM "open")`;
  }

  /** Only once the change is committed: a page connecting again must see it. */
  private hangUpOn(userId: string): void {
    this.tenantContext.runDetached(async () => this.liveConnections.hangUpOn(userId));
  }
}
