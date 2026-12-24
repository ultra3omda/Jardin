import { DEFAULT_BRAND, type TenantBrand } from '@ecole-saas/shared';
import { Injectable } from '@nestjs/common';
import { UserRole, type Prisma, type Tenant } from '@prisma/client';

import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { ResendService } from '../common/email/resend.service';
import { InviteEmail, inviteSubject } from '../common/email/templates/invite';
import { PrismaService } from '../common/prisma/prisma.service';
import type { SentInviteDto } from './dto/director-invitation.dto';
import type { InviteTokenCreatedDto, InviteTokenStatus } from './dto/invite-token-response.dto';
import { InviteTokensService } from './invite-tokens.service';

const INVITE_EXPIRES_IN_DAYS = 14;

/** The school somebody is invited to direct. */
export type InvitingSchool = Pick<Tenant, 'id' | 'name' | 'brand' | 'locale'>;

/** Whoever invites, and where their request came from. */
export interface InviteIssuer {
  id: string;
  meta?: RequestMeta;
}

/** Where the invitations to direct a school stand. */
export interface InvitationState {
  /** The last one. */
  status: InviteTokenStatus;
  email: string | null;
  /** Somebody joined the school with one of them. */
  isAnswered: boolean;
}

/** What has to change together with a new link. */
type InviteChange = (tx: Prisma.TransactionClient) => Promise<void>;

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
      subject: inviteSubject(school.locale, school.name),
      template: InviteEmail({
        locale: school.locale,
        inviterName: await this.nameOf(inviterId),
        tenantName: school.name,
        brand: { ...DEFAULT_BRAND, ...brand },
        registerUrl: invite.url,
        expiresInDays: INVITE_EXPIRES_IN_DAYS,
      }),
    });
    return success;
  }

  /**
   * Sends another link in place of the ones still waiting for an answer.
   *
   * @param replaced which of them it replaces: every other one goes on working.
   */
  async renew(
    school: InvitingSchool,
    email: string,
    issuer: InviteIssuer,
    replaced: Prisma.InviteTokenWhereInput,
    change: InviteChange = () => Promise.resolve(),
  ): Promise<SentInviteDto> {
    const invite = await this.prisma.$transaction(async (tx) => {
      await change(tx);
      await this.inviteTokens.cancel(tx, school.id, replaced, issuer);
      return this.issue(tx, school, email, issuer);
    });
    return {
      id: invite.id,
      url: invite.url,
      expiresAt: invite.expiresAt,
      invitedEmail: email,
      emailSent: await this.send(school, invite, issuer.id),
    };
  }

  /**
   * Where the invitations of these schools stand, by school; nothing for those that never
   * had any.
   *
   * Those sent before invitations named their school are only known by the address of its
   * director. Used, they made that person create another school: this one is still waiting.
   */
  async statesOf(
    schools: readonly { id: string; directorEmail?: string }[],
  ): Promise<Map<string, InvitationState>> {
    const invites = await this.prisma.inviteToken.findMany({
      where: {
        intendedRole: UserRole.SCHOOL_ADMIN,
        OR: [
          { tenantId: { in: schools.map(({ id }) => id) } },
          {
            tenantId: null,
            invitedEmail: { in: schools.flatMap(({ directorEmail }) => directorEmail ?? []) },
          },
        ],
      },
      orderBy: { createdAt: 'desc' },
      select: { tenantId: true, invitedEmail: true, consumedAt: true, expiresAt: true },
    });

    const states = new Map<string, InvitationState>();
    for (const { id, directorEmail } of schools) {
      const own = invites.filter(({ tenantId, invitedEmail }) =>
        tenantId === null ? invitedEmail === directorEmail : tenantId === id,
      );
      const [last] = own;
      if (!last) continue;
      const isPending = !last.consumedAt && last.expiresAt.getTime() > Date.now();
      const isUsedHere = last.consumedAt !== null && last.tenantId !== null;
      states.set(id, {
        status: isUsedHere ? 'consumed' : isPending ? 'pending' : 'expired',
        email: last.invitedEmail,
        isAnswered: own.some(({ consumedAt, tenantId }) => consumedAt && tenantId),
      });
    }
    return states;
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
