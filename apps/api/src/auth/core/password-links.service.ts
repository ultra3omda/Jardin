import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import type { RequestMeta } from '../utils/request-meta.utils';
import { generateRefreshToken, hashRefreshToken } from '../utils/token.utils';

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

  async mint(owner: PasswordLinkOwner, ttlMs: number, meta: RequestMeta = {}): Promise<string> {
    const token = generateRefreshToken();
    await this.prisma.passwordResetToken.create({
      data: {
        id: createId(),
        userId: owner.id,
        tokenHash: hashRefreshToken(token),
        expiresAt: new Date(Date.now() + ttlMs),
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
    });
    return `${this.pageUrl(owner.tenantSlug, 'reset-password')}?token=${token}`;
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
