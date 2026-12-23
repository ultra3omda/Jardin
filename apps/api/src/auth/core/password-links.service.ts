import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import type { RequestMeta } from '../utils/request-meta.utils';
import { generateRefreshToken, hashRefreshToken } from '../utils/token.utils';

/** Links somebody can be sent on request, so that nobody fills a mailbox with them. */
const ON_REQUEST = { links: 5, windowMs: 6 * 60 * 60 * 1000 };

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
   * them are waiting in the mailbox: those still work.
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
      const waiting = await tx.passwordResetToken.count({
        where: {
          userId: owner.id,
          consumedAt: null,
          createdAt: { gt: new Date(Date.now() - ON_REQUEST.windowMs) },
        },
      });
      return waiting < ON_REQUEST.links ? this.create(tx, owner, ttlMs, meta) : null;
    });
  }

  /** @returns the address of the page where the password is chosen. */
  async mint(owner: PasswordLinkOwner, ttlMs: number): Promise<string> {
    const { url } = await this.create(this.prisma, owner, ttlMs, {});
    return url;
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
