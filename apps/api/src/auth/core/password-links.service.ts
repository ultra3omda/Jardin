import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';

import { PrismaService } from '../../common/prisma/prisma.service';
import type { RequestMeta } from '../utils/request-meta.utils';
import { generateRefreshToken, hashRefreshToken } from '../utils/token.utils';

/** Whoever the link is for. `tenantSlug` is null for platform accounts. */
export interface PasswordLinkOwner {
  id: string;
  tenantSlug: string | null;
}

/**
 * Mints the single-use links through which somebody chooses a password: after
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
