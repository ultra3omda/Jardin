import { setTimeout as sleep } from 'node:timers/promises';
import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import type { Tenant } from '@prisma/client';
import { createElement } from 'react';
import { DEFAULT_BRAND, type TenantBrand } from '@ecole-saas/shared';

import { PasswordLinksService } from '../../auth/core/password-links.service';
import { ResendService } from '../../common/email/resend.service';
import { WelcomeAccountEmail } from '../../common/email/templates/welcome-account';
import { PrismaService } from '../../common/prisma/prisma.service';
import { TenantContextService } from '../../common/tenant/tenant-context.service';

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

type School = Pick<Tenant, 'name' | 'slug' | 'brand'>;

/**
 * Tells people their school has opened an account for them, with a link to
 * choose their own password. Best effort: the school already holds a temporary
 * password, so a mail that cannot be sent never fails the creation.
 */
@Injectable()
export class WelcomeMailService implements OnModuleDestroy {
  private readonly logger = new Logger(WelcomeMailService.name);
  private isStopping = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
    private readonly passwordLinks: PasswordLinksService,
    private readonly resend: ResendService,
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
      select: { name: true, slug: true, brand: true },
    });
    if (!school) return;

    for (const [index, recipient] of recipients.entries()) {
      if (index > 0) await sleep(PACE_MS, undefined, { ref: false });
      if (this.isStopping) return;
      await this.sendOne(school, recipient);
    }
  }

  private async sendOne(school: School, recipient: WelcomeMailRecipient): Promise<void> {
    try {
      const passwordUrl = await this.passwordLinks.mint(
        { id: recipient.id, tenantSlug: school.slug },
        LINK_TTL_MS,
      );
      const storedBrand = (school.brand ?? {}) as Partial<TenantBrand>;
      const result = await this.resend.send({
        to: recipient.email,
        subject: `${school.name} vous a ouvert un compte`,
        template: createElement(WelcomeAccountEmail, {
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
