import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createElement } from 'react';
import { DEFAULT_BRAND, type TenantBrand } from '@ecole-saas/shared';

import { ResendService } from '../common/email/resend.service';
import { ResetPasswordEmail, resetPasswordSubject } from '../common/email/templates/reset-password';
import { errorKind } from '../common/logger/error-kind';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { schoolSender } from '../notifications/delivery/school-sender';
import { normalizeEmail } from '../users/accounts/new-account';
import { AccountSessionsService } from './core/account-sessions.service';
import { AuthTrailService } from './core/auth-trail.service';
import { PasswordLinksService, type PasswordLink } from './core/password-links.service';
import { openAccountsWhere } from './utils/open-accounts.utils';
import type { RequestMeta } from './utils/request-meta.utils';
import { hashRefreshToken } from './utils/token.utils';

const RESET_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

const RECIPIENT_SELECT = {
  id: true,
  email: true,
  firstName: true,
  locale: true,
  tenant: { select: { id: true, name: true, slug: true, brand: true } },
} satisfies Prisma.UserSelect;

type Recipient = Prisma.UserGetPayload<{ select: typeof RECIPIENT_SELECT }>;

@Injectable()
export class PasswordRecoveryService {
  private readonly logger = new Logger(PasswordRecoveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly resend: ResendService,
    private readonly passwordLinks: PasswordLinksService,
    private readonly accountSessions: AccountSessionsService,
    private readonly trail: AuthTrailService,
    private readonly tenantContext: TenantContextService,
  ) {}

  /**
   * Best-effort password-reset email. ALWAYS resolves successfully (no
   * exceptions thrown) — anti-enumeration: an attacker probing emails
   * cannot distinguish "user exists" from "user does not exist". The mails
   * leave after the answer, which would otherwise take longer for an account.
   *
   * If the same email exists under multiple tenants, sends one mail per
   * matched account (each with its own scoped token). Caller can pass
   * `tenantSlug` to pin to a single tenant.
   */
  async forgot(
    email: string,
    tenantSlug: string | undefined,
    meta: RequestMeta = {},
  ): Promise<void> {
    const recipients = await this.prisma.user.findMany({
      where: openAccountsWhere(email, tenantSlug),
      select: RECIPIENT_SELECT,
    });

    await this.trail.record('auth.password.forgot', {
      metadata: { email: normalizeEmail(email), matchCount: recipients.length, tenantSlug },
      ...meta,
    });
    this.tenantContext.runDetached(() =>
      Promise.all(recipients.map((recipient) => this.sendLink(recipient, meta))),
    );
  }

  /**
   * Validate the token, then atomically: mark the token consumed, set the
   * new bcrypt-hashed password + passwordChangedAt timestamp, and revoke
   * ALL active refresh tokens for that user. The change-of-password forces
   * every existing session to require a fresh login, and ends the links sent
   * before it.
   *
   * The link was read in the mailbox, so using it also proves the address.
   */
  async reset(
    plaintext: string,
    newPassword: string,
    meta: RequestMeta = {},
  ): Promise<{ userId: string }> {
    const tokenHash = hashRefreshToken(plaintext);
    const stored = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored || stored.user.deletedAt) {
      throw new BadRequestException({
        code: 'PASSWORD_RESET_TOKEN_UNKNOWN',
        message: 'Ce lien de réinitialisation est invalide.',
      });
    }
    if (stored.consumedAt) throw this.linkConsumed();
    if (stored.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException({
        code: 'PASSWORD_RESET_TOKEN_EXPIRED',
        message: 'Ce lien de réinitialisation a expiré. Demandez-en un nouveau.',
      });
    }

    const rounds = this.config.get<number>('bcryptRounds', 12);
    const passwordHash = await bcrypt.hash(newPassword, rounds);

    await this.accountSessions.closeAllWith(stored.userId, async (tx, now) => {
      if (!(await this.passwordLinks.consume(tx, stored.id, now))) throw this.linkConsumed();
      await this.passwordLinks.endAll(tx, stored.userId, now);
      await tx.user.update({
        where: { id: stored.userId },
        data: {
          passwordHash,
          passwordChangedAt: now,
          emailVerifiedAt: stored.user.emailVerifiedAt ?? now,
        },
      });
    });

    await this.trail.record('auth.password.reset', {
      userId: stored.userId,
      tenantId: stored.user.tenantId,
      ...meta,
    });

    this.logger.log(
      `Password reset for userId=${stored.userId} — all active sessions revoked`,
    );
    return { userId: stored.userId };
  }

  // ===== Private =====

  private async sendLink(recipient: Recipient, meta: RequestMeta): Promise<void> {
    const { id, tenant } = recipient;
    try {
      const link = await this.passwordLinks.mintOnRequest(
        { id, tenantSlug: tenant?.slug ?? null },
        RESET_TOKEN_TTL_MS,
        meta,
      );
      if (!link) {
        this.logger.warn(`No reset link for userId=${id}: too many were sent lately`);
        return;
      }
      const failure = await this.mailLink(recipient, link);
      if (!failure) return;
      this.logger.warn(`Reset email could not be sent to userId=${id}: ${failure}`);
      await this.passwordLinks.drop(link);
    } catch (err) {
      this.logger.error(`No reset link for userId=${id}: ${errorKind(err)}`);
    }
  }

  /** @returns why the mail did not leave, or null when it did. */
  private async mailLink(
    { email, firstName, locale, tenant }: Recipient,
    { url }: PasswordLink,
  ): Promise<string | null> {
    const storedBrand = (tenant?.brand ?? {}) as Partial<TenantBrand>;
    try {
      const { success, error = 'unknown' } = await this.resend.send({
        tenantId: tenant?.id ?? null,
        kind: 'password-reset',
        from:
          tenant?.name && schoolSender(tenant.name, this.config.getOrThrow<string>('email.from')),
        to: email,
        subject: resetPasswordSubject(locale, tenant?.name),
        template: createElement(ResetPasswordEmail, {
          locale,
          firstName,
          resetUrl: url,
          brand: { ...DEFAULT_BRAND, ...storedBrand },
          tenantName: tenant?.name,
        }),
      });
      return success ? null : error;
    } catch (err) {
      return errorKind(err);
    }
  }

  private linkConsumed(): BadRequestException {
    return new BadRequestException({
      code: 'PASSWORD_RESET_TOKEN_CONSUMED',
      message:
        'Ce lien de réinitialisation a déjà été utilisé, ou votre mot de passe a changé depuis.',
    });
  }
}
