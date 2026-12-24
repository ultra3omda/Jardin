import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { DEFAULT_TIME_ZONE, isReservedForKlasso } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import { Locale, TenantStatus, UserRole, type Tenant } from '@prisma/client';

import { DEMO_TENANT_SLUG_PREFIX } from '../admin/constants/demo-tenants';
import type { SentInviteDto } from '../admin/dto/director-invitation.dto';
import { InviteSummaryDto } from '../admin/dto/tenant-response.dto';
import { alreadyDirected, directorAddressUnknown } from '../admin/school-direction';
import { SchoolDirectorsService } from '../admin/school-directors.service';
import { SchoolInvitationsService } from '../admin/school-invitations.service';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { normalizeEmail } from '../users/accounts/new-account';
import {
  CreateOrganizationResponseDto,
  OrganizationSummaryDto,
} from './dto/commercial-response.dto';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import {
  ORGANIZATION_CREATED,
  OrganizationAccessService,
  type SalesActor,
} from './organization-access.service';
import { OrganizationContractsService, toContractSummary } from './organization-contracts.service';

/**
 * GTM — Commercial back-office. A COMMERCIAL (or SUPER_ADMIN) attaches a signed
 * contract and creates the organization they closed; the future SCHOOL_ADMIN is
 * then invited by email to create their account and personalize the app.
 *
 * COMMERCIAL is a platform role with `tenantId = null`, kept by the tenant-isolation
 * extension from every tenant-scoped model, the accounts of a school included. The
 * entities touched here (Tenant, Contract, InviteToken) are not tenant-scoped.
 */
@Injectable()
export class CommercialService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: OrganizationAccessService,
    private readonly contracts: OrganizationContractsService,
    private readonly invitations: SchoolInvitationsService,
    private readonly directors: SchoolDirectorsService,
    private readonly auditTrail: AuditTrailService,
  ) {}

  /**
   * Create the signed organization: tenant (PENDING_ONBOARDING) + contract +
   * an invite bound to that tenant, all or nothing, then email the admin. No
   * placeholder user is created — the SCHOOL_ADMIN account is provisioned at
   * /register time.
   */
  async createOrganization(
    actor: SalesActor,
    dto: CreateOrganizationDto,
    meta: RequestMeta,
  ): Promise<CreateOrganizationResponseDto> {
    const slug = dto.slug.toLowerCase().trim();
    const adminEmail = normalizeEmail(dto.adminEmail);

    if (isReservedForKlasso(slug)) {
      throw new BadRequestException({ code: 'SLUG_RESERVED', message: `Le slug "${slug}" est réservé.` });
    }
    const existing = await this.prisma.tenant.findUnique({ where: { slug } });
    if (existing) {
      throw new ConflictException({ code: 'SLUG_TAKEN', message: `Le slug "${slug}" est déjà utilisé.` });
    }

    const { tenant, contract, invite } = await this.prisma.$transaction(async (tx) => {
      const newTenant = await tx.tenant.create({
        data: {
          id: createId(),
          name: dto.name.trim(),
          slug,
          type: dto.type,
          locale: dto.locale ?? Locale.fr,
          timezone: DEFAULT_TIME_ZONE,
          // The invited admin must run the blocking wizard before using the app.
          // Set explicitly: the column default is ACTIVE (ADR 0016 §9).
          status: TenantStatus.PENDING_ONBOARDING,
        },
      });
      // The signed contract is optional — a commercial may register the org now
      // and attach the PDF later.
      const newContract = dto.contract
        ? await this.contracts.create(tx, newTenant.id, dto.contract, actor)
        : null;
      const link = await this.invitations.issue(tx, newTenant, adminEmail, { id: actor.id, meta });
      await this.auditTrail.record(
        {
          action: ORGANIZATION_CREATED,
          resource: 'commercial',
          metadata: {
            tenantId: newTenant.id,
            slug,
            adminEmail,
            contractId: newContract?.id ?? null,
            inviteTokenId: link.id,
          },
        },
        { id: actor.id, tenantId: null },
        meta,
        tx,
      );
      return { tenant: newTenant, contract: newContract, invite: link };
    });

    const inviteEmailSent =
      dto.sendInviteEmail !== false && (await this.invitations.send(tenant, invite, actor.id));

    return {
      organization: await this.summary(tenant),
      contract: contract ? toContractSummary(contract) : null,
      invite: { id: invite.id, url: invite.url, expiresAt: invite.expiresAt } satisfies InviteSummaryDto,
      inviteEmailSent,
    };
  }

  /** The seeded demo schools (slug `demo-*`) are no part of the commercial pipeline. */
  async listOrganizations(actor: SalesActor): Promise<OrganizationSummaryDto[]> {
    const schools = await this.prisma.tenant.findMany({
      where: {
        AND: [
          await this.access.visibleTo(actor),
          { slug: { not: { startsWith: DEMO_TENANT_SLUG_PREFIX } } },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });
    return this.summarize(schools);
  }

  async getOrganization(id: string, actor: SalesActor): Promise<OrganizationSummaryDto> {
    return this.summary(await this.access.findOrThrow(id, actor));
  }

  /**
   * Invites the director once more, at another address if the first one was wrong. The
   * platform also looks at the accounts of the school, which an agent may not read.
   */
  async resendInvite(
    id: string,
    actor: SalesActor,
    meta: RequestMeta,
    email?: string,
  ): Promise<SentInviteDto> {
    const issuer = { id: actor.id, meta };
    const school = await this.access.findOrThrow(id, actor);
    if (actor.role === UserRole.SUPER_ADMIN) {
      return this.directors.resendInvite(id, issuer, email);
    }
    const state = (await this.invitations.statesOf([school])).get(id);
    if (state?.isAnswered || school.onboardingCompletedAt) throw alreadyDirected();
    const address = email ? normalizeEmail(email) : state?.email;
    if (!address) throw directorAddressUnknown();
    return this.invitations.renew(school, address, issuer, { tenantId: id });
  }

  private async summary(school: Tenant): Promise<OrganizationSummaryDto> {
    const [summary] = await this.summarize([school]);
    return summary!;
  }

  private async summarize(schools: readonly Tenant[]): Promise<OrganizationSummaryDto[]> {
    const [contracts, states] = await Promise.all([
      this.prisma.contract.groupBy({
        by: ['tenantId'],
        where: { tenantId: { in: schools.map(({ id }) => id) } },
        _count: { _all: true },
      }),
      this.invitations.statesOf(schools),
    ]);
    const contractsOf = new Map(contracts.map(({ tenantId, _count }) => [tenantId, _count._all]));

    return schools.map((school) => {
      const invitation = states.get(school.id);
      return {
        id: school.id,
        name: school.name,
        slug: school.slug,
        type: school.type,
        locale: school.locale,
        status: school.status,
        onboardingCompleted: school.onboardingCompletedAt !== null,
        createdAt: school.createdAt.toISOString(),
        inviteStatus: invitation?.isAnswered ? 'consumed' : (invitation?.status ?? null),
        invitedEmail: invitation?.email ?? null,
        contractsCount: contractsOf.get(school.id) ?? 0,
      };
    });
  }
}
