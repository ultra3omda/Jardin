import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import type { RequestMeta } from '../utils/request-meta.utils';
import { generateRefreshToken, hashRefreshToken } from '../utils/token.utils';

const HOUR_MS = 60 * 60 * 1000;
/** Links somebody can be sent on request, so that nobody fills a mailbox with them. */
const ON_REQUEST = { links: 5, windowMs: 6 * HOUR_MS };
/** Used or not: whoever uses theirs at once would otherwise be sent as many as they like. */
const IN_A_DAY = { links: 10, windowMs: 24 * HOUR_MS };

export interface PasswordLink {
  id: string;
  url: string;
}

/** Whoever the link is for. `tenantSlug` is null for platform accounts. */
export interface PasswordLinkOwner {
  id: string;
  tenantSlug: string | null;
}

/**
 * The single-use links through which somebody chooses a password: after
 * "forgot password", and when a school opens an account for them. Only the
 * hash of the token is stored.
 */
@Injectable()
export class PasswordLinksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /**
   * A link for whoever asked for one, or says to be them. Null when enough of
   * them are waiting in the mailbox, where they still work, or were sent today.
   */
  async mintOnRequest(
    owner: PasswordLinkOwner,
    ttlMs: number,
    meta: RequestMeta,
  ): Promise<PasswordLink | null> {
    return this.prisma.$transaction(async (tx) => {
      // Requests for the same account take turns, or each would miss the others.
      const turn = `password links: ${owner.id}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${turn}, 0))`;
      const sent = await tx.passwordResetToken.findMany({
        where: { userId: owner.id, createdAt: { gt: new Date(Date.now() - IN_A_DAY.windowMs) } },
        select: { createdAt: true, consumedAt: true },
        take: IN_A_DAY.links,
        orderBy: { createdAt: 'desc' },
      });
      const recently = Date.now() - ON_REQUEST.windowMs;
      const waiting = sent.filter(
        ({ createdAt, consumedAt }) => !consumedAt && createdAt.getTime() > recently,
      );
      const isEnough = sent.length >= IN_A_DAY.links || waiting.length >= ON_REQUEST.links;
      return isEnough ? null : this.create(tx, owner, ttlMs, meta);
    });
  }

  /**
   * A link for somebody who did not ask for one, written to them at this address.
   *
   * @returns the address of the page where the password is chosen. Null once the account is
   * closed, or has another address, and for somebody who has no access.
   */
  async mintFor(
    { email, ...owner }: PasswordLinkOwner & { email: string },
    ttlMs: number,
  ): Promise<string | null> {
    return this.prisma.$transaction(async (tx) => {
      // Held until the link is stored: a change that comes after will end it.
      const [holder] = await tx.$queryRaw<unknown[]>`
        SELECT 1 FROM "users"
        WHERE "id" = ${owner.id} AND "email" = ${email} AND "deletedAt" IS NULL AND "hasAccess"
        FOR SHARE`;
      return holder ? (await this.create(tx, owner, ttlMs, {})).url : null;
    });
  }

  /** Forgets a link that did not leave, so that it does not count as one sent. */
  async drop({ id }: PasswordLink): Promise<void> {
    await this.prisma.passwordResetToken.deleteMany({ where: { id } });
  }

  private async create(
    db: Pick<Prisma.TransactionClient, 'passwordResetToken'>,
    owner: PasswordLinkOwner,
    ttlMs: number,
    meta: RequestMeta,
  ): Promise<PasswordLink> {
    const id = createId();
    const token = generateRefreshToken();
    await db.passwordResetToken.create({
      data: {
        id,
        userId: owner.id,
        tokenHash: hashRefreshToken(token),
        expiresAt: new Date(Date.now() + ttlMs),
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
    });
    return { id, url: `${this.pageUrl(owner.tenantSlug, 'reset-password')}?token=${token}` };
  }

  /** Uses a link up. False when it was used, or ended, in the meantime. */
  async consume(tx: Prisma.TransactionClient, linkId: string, at: Date): Promise<boolean> {
    const { count } = await tx.passwordResetToken.updateMany({
      where: { id: linkId, consumedAt: null },
      data: { consumedAt: at },
    });
    return count > 0;
  }

  /** Ends every link of an account: a new password outdates those sent before. */
  async endAll(tx: Prisma.TransactionClient, userId: string, at: Date): Promise<void> {
    await tx.passwordResetToken.updateMany({
      where: { userId, consumedAt: null },
      data: { consumedAt: at },
    });
  }

  /** The sign-in page of a school. */
  loginUrl(tenantSlug: string): string {
    return this.pageUrl(tenantSlug, 'login');
  }

  /** Pages under /t/<slug> carry the colours and logo of the school. */
  private pageUrl(tenantSlug: string | null, page: string): string {
    const baseUrl = this.config.get<string>('webAppUrl', 'https://klasso.tn');
    return tenantSlug ? `${baseUrl}/t/${tenantSlug}/${page}` : `${baseUrl}/${page}`;
  }
}
