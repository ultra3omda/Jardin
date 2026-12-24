import { setTimeout as sleep } from 'node:timers/promises';
import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Tenant } from '@prisma/client';
import { createElement } from 'react';
import { DEFAULT_BRAND, type TenantBrand } from '@ecole-saas/shared';

import { PasswordLinksService } from '../../auth/core/password-links.service';
import { ResendService } from '../../common/email/resend.service';
import {
  WelcomeAccountEmail,
  welcomeAccountSubject,
} from '../../common/email/templates/welcome-account';
import { PrismaService } from '../../common/prisma/prisma.service';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { schoolSender } from '../../notifications/delivery/school-sender';

const LINK_TTL_DAYS = 7;
const LINK_TTL_MS = LINK_TTL_DAYS * 24 * 60 * 60 * 1000;

/**
 * The mail provider accepts 10 requests per second for the whole platform.
 * Half of it is left to the mails other people are waiting for.
 */
const PACE_MS = 200;

export interface WelcomeMailRecipient {
  id: string;
  email: string;
  firstName: string;
}

type School = Pick<Tenant, 'id' | 'name' | 'slug' | 'brand' | 'locale'>;

/**
 * Tells people their school has opened an account for them, with a link to
 * choose their own password. Best effort: the school already holds a temporary
 * password, so a mail that cannot be sent never fails the creation.
 */
@Injectable()
export class WelcomeMailService implements OnModuleDestroy {
  private readonly logger = new Logger(WelcomeMailService.name);
  private isStopping = false;
  private nextTurn = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
    private readonly passwordLinks: PasswordLinksService,
    private readonly resend: ResendService,
    private readonly config: ConfigService,
  ) {}

  onModuleDestroy(): void {
    this.isStopping = true;
  }

  /** Returns at once; the mails leave once the accounts are committed. */
  schedule(tenantId: string, recipients: readonly WelcomeMailRecipient[]): void {
    if (recipients.length === 0) return;
    this.tenantContext.runDetached(() => this.sendAll(tenantId, recipients));
  }

  private async sendAll(
    tenantId: string,
    recipients: readonly WelcomeMailRecipient[],
  ): Promise<void> {
    const school = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, slug: true, brand: true, locale: true },
    });
    if (!school) return;

    for (const recipient of recipients) {
      await this.waitForTurn();
      if (this.isStopping) return;
      await this.sendOne(school, recipient);
    }
  }

  /** The last of a long list waits for minutes: the account may be gone by then. */
  private async isStillOpen(userId: string): Promise<boolean> {
    return (await this.prisma.user.count({ where: { id: userId, deletedAt: null } })) > 0;
  }

  /** One pace for the whole service: two imports at once must not add up. */
  private async waitForTurn(): Promise<void> {
    const now = Date.now();
    const turn = Math.max(now, this.nextTurn);
    this.nextTurn = turn + PACE_MS;
    await sleep(turn - now, undefined, { ref: false });
  }

  private async sendOne(school: School, recipient: WelcomeMailRecipient): Promise<void> {
    try {
      if (!(await this.isStillOpen(recipient.id))) return;
      const passwordUrl = await this.passwordLinks.mint(
        { id: recipient.id, tenantSlug: school.slug },
        LINK_TTL_MS,
      );
      const storedBrand = (school.brand ?? {}) as Partial<TenantBrand>;
      const result = await this.resend.send({
        tenantId: school.id,
        kind: 'welcome',
        from: schoolSender(school.name, this.config.getOrThrow<string>('email.from')),
        to: recipient.email,
        // Whoever has never signed in has not chosen a language: the school's is the best guess.
        subject: welcomeAccountSubject(school.locale, school.name),
        template: createElement(WelcomeAccountEmail, {
          locale: school.locale,
          firstName: recipient.firstName,
          schoolName: school.name,
          passwordUrl,
          loginUrl: this.passwordLinks.loginUrl(school.slug),
          expiresInDays: LINK_TTL_DAYS,
          brand: { ...DEFAULT_BRAND, ...storedBrand },
        }),
      });
      if (!result.success) {
        this.logger.warn(`Welcome mail not sent to userId=${recipient.id}: ${result.error}`);
      }
    } catch (err) {
      this.logger.error(`Welcome mail failed for userId=${recipient.id}: ${String(err)}`);
    }
  }
}
