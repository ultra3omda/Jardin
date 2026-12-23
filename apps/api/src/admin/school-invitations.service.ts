import { DEFAULT_BRAND, type TenantBrand } from '@ecole-saas/shared';
import { Injectable } from '@nestjs/common';
import { UserRole, type Prisma, type Tenant } from '@prisma/client';

import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { ResendService } from '../common/email/resend.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type { InviteTokenCreatedDto } from './dto/invite-token-response.dto';
import { DirectorInvitationEmail } from './emails/director-invitation';
import { InviteTokensService } from './invite-tokens.service';

const INVITE_EXPIRES_IN_DAYS = 14;

/** The school somebody is invited to direct. */
export type InvitingSchool = Pick<Tenant, 'id' | 'name' | 'brand'>;

/** Whoever invites, and where their request came from. */
export interface InviteIssuer {
  id: string;
  meta?: RequestMeta;
}

/**
 * The links that make somebody the director of a school which already exists. Every
 * one names its school: whoever answers joins it, and creates no other.
 */
@Injectable()
export class SchoolInvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inviteTokens: InviteTokensService,
    private readonly resend: ResendService,
  ) {}

  /** @param baseUrl the site the link leads to, when it is the school's own address. */
  issue(
    db: Prisma.TransactionClient,
    school: Pick<Tenant, 'id'>,
    email: string,
    issuer: InviteIssuer,
    baseUrl?: string,
  ): Promise<InviteTokenCreatedDto> {
    return this.inviteTokens.create(
      issuer.id,
      {
        invitedEmail: email,
        intendedRole: UserRole.SCHOOL_ADMIN,
        expiresInDays: INVITE_EXPIRES_IN_DAYS,
      },
      issuer.meta,
      { tenantId: school.id, baseUrl, db },
    );
  }

  /**
   * Sends a link, once it is stored for good.
   *
   * @param inviterId who signs the mail; Klasso itself when nobody does.
   * @returns whether the mail left. The link has to be given by hand when it did not.
   */
  async send(
    school: InvitingSchool,
    invite: Pick<InviteTokenCreatedDto, 'url' | 'invitedEmail'>,
    inviterId?: string,
  ): Promise<boolean> {
    if (!invite.invitedEmail) return false;
    const brand = (school.brand ?? {}) as Partial<TenantBrand>;
    const { success } = await this.resend.send({
      tenantId: null,
      kind: 'school-invite',
      to: invite.invitedEmail,
      subject: `Rejoignez ${school.name} sur Klasso`,
      template: DirectorInvitationEmail({
        inviterName: await this.nameOf(inviterId),
        schoolName: school.name,
        brand: { ...DEFAULT_BRAND, ...brand },
        registerUrl: invite.url,
        expiresInDays: INVITE_EXPIRES_IN_DAYS,
      }),
    });
    return success;
  }

  private async nameOf(inviterId: string | undefined): Promise<string> {
    if (!inviterId) return 'Klasso';
    const inviter = await this.prisma.user.findUnique({
      where: { id: inviterId },
      select: { firstName: true, lastName: true },
    });
    return inviter ? `${inviter.firstName} ${inviter.lastName}`.trim() : 'Klasso';
  }
}
