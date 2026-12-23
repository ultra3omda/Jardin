import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DEFAULT_TIME_ZONE, RESERVED_SLUGS } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import { Contract, Locale, Prisma, TenantStatus, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { DEMO_TENANT_SLUG_PREFIX } from '../admin/constants/demo-tenants';
import { InviteSummaryDto } from '../admin/dto/tenant-response.dto';
import { SchoolInvitationsService } from '../admin/school-invitations.service';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { R2Service } from '../common/r2/r2.service';
import {
  CommercialAgentDto,
  ContractSummaryDto,
  CreateOrganizationResponseDto,
  OrganizationSummaryDto,
} from './dto/commercial-response.dto';
import { CreateCommercialAgentDto } from './dto/create-commercial-agent.dto';
import { CreateOrganizationDto } from './dto/create-organization.dto';

const CONTRACT_UPLOAD_TTL_S = 300;
const CONTRACT_DOWNLOAD_TTL_S = 600;

/**
 * GTM — Commercial back-office. A COMMERCIAL (or SUPER_ADMIN) attaches a signed
 * contract and creates the organization they closed; the future SCHOOL_ADMIN is
 * then invited by email to create their account and personalize the app.
 *
 * Uses the RAW {@link PrismaService} on purpose: COMMERCIAL is a platform role
 * with `tenantId = null`, blocked by the tenant-isolation extension from every
 * tenant-scoped model. The entities touched here (Tenant, Contract, InviteToken,
 * User-for-agents) are not tenant-filtered, so the raw client is the right tool.
 */
@Injectable()
export class CommercialService {
  private readonly logger = new Logger(CommercialService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly invitations: SchoolInvitationsService,
    private readonly auditTrail: AuditTrailService,
    private readonly r2: R2Service,
    private readonly config: ConfigService,
  ) {}

  /** Presigned PUT URL so the browser uploads the signed PDF directly to R2. */
  async createContractUploadUrl(
    fileName: string,
    contentType: string,
  ): Promise<{ uploadUrl: string; fileKey: string }> {
    const fileKey = `contracts/${createId()}.pdf`;
    const uploadUrl = await this.r2.signedPutUrl(fileKey, contentType, CONTRACT_UPLOAD_TTL_S);
    this.logger.log(`Contract upload URL minted key=${fileKey} (${fileName})`);
    return { uploadUrl, fileKey };
  }

  /**
   * Create the signed organization: tenant (PENDING_ONBOARDING) + contract +
   * an invite bound to that tenant, all or nothing, then email the admin. No
   * placeholder user is created — the SCHOOL_ADMIN account is provisioned at
   * /register time.
   */
  async createOrganization(
    actorId: string,
    dto: CreateOrganizationDto,
    meta: RequestMeta = {},
  ): Promise<CreateOrganizationResponseDto> {
    const slug = dto.slug.toLowerCase().trim();
    const adminEmail = dto.adminEmail.trim().toLowerCase();

    if (RESERVED_SLUGS.has(slug)) {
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
        ? await tx.contract.create({
            data: {
              id: createId(),
              tenantId: newTenant.id,
              reference: dto.contract.reference?.trim() || null,
              fileKey: dto.contract.fileKey,
              fileName: dto.contract.fileName,
              signedAt: new Date(dto.contract.signedAt),
              startDate: new Date(dto.contract.startDate),
              endDate: dto.contract.endDate ? new Date(dto.contract.endDate) : null,
              notes: dto.contract.notes?.trim() || null,
              createdById: actorId,
            },
          })
        : null;
      const link = await this.invitations.issue(tx, newTenant, adminEmail, { id: actorId, meta });
      await this.trace(tx, 'commercial.organization.created', actorId, meta, {
        tenantId: newTenant.id,
        slug,
        adminEmail,
        contractId: newContract?.id ?? null,
        inviteTokenId: link.id,
      });
      return { tenant: newTenant, contract: newContract, invite: link };
    });

    const inviteEmailSent =
      dto.sendInviteEmail !== false && (await this.invitations.send(tenant, invite, actorId));

    return {
      organization: await this.buildSummary(tenant.id),
      contract: contract ? this.contractToDto(contract) : null,
      invite: { id: invite.id, url: invite.url, expiresAt: invite.expiresAt } satisfies InviteSummaryDto,
      inviteEmailSent,
    };
  }

  /**
   * List organizations. SUPER_ADMIN sees all; a COMMERCIAL sees only the ones
   * they closed (i.e. tenants holding a contract they created).
   */
  async listOrganizations(actorId: string, role: UserRole): Promise<OrganizationSummaryDto[]> {
    // Exclude seeded demo schools (slug `demo-*`) from the commercial pipeline.
    const notDemo = { not: { startsWith: DEMO_TENANT_SLUG_PREFIX } };
    let where: Prisma.TenantWhereInput;
    if (role === UserRole.SUPER_ADMIN) {
      where = { deletedAt: null, slug: notDemo };
    } else {
      // A commercial owns the orgs they registered. The link is the contract
      // they created — but contracts are now optional, so also resolve orgs
      // from the `commercial.organization.created` audit trail.
      const createdLogs = await this.prisma.auditLog.findMany({
        where: { action: 'commercial.organization.created', userId: actorId },
        select: { metadata: true },
      });
      const ownedIds = createdLogs
        .map((l) => (l.metadata as { tenantId?: string } | null)?.tenantId)
        .filter((id): id is string => typeof id === 'string');
      where = {
        deletedAt: null,
        slug: notDemo,
        OR: [
          { contracts: { some: { createdById: actorId } } },
          ...(ownedIds.length > 0 ? [{ id: { in: ownedIds } }] : []),
        ],
      };
    }
    const tenants = await this.prisma.tenant.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
    return Promise.all(tenants.map((t) => this.buildSummary(t.id)));
  }

  async getOrganization(
    id: string,
    actorId: string,
    role: UserRole,
  ): Promise<OrganizationSummaryDto> {
    await this.assertOrgVisible(id, actorId, role);
    return this.buildSummary(id);
  }

  /** Signed GET URL to download the latest contract PDF for an organization. */
  async getContractDownloadUrl(
    tenantId: string,
    actorId: string,
    role: UserRole,
  ): Promise<{ url: string; fileName: string }> {
    await this.assertOrgVisible(tenantId, actorId, role);
    const contract = await this.prisma.contract.findFirst({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
    if (!contract) throw new NotFoundException({ code: 'CONTRACT_NOT_FOUND' });
    const url = await this.r2.signedGetUrl(contract.fileKey, CONTRACT_DOWNLOAD_TTL_S);
    return { url, fileName: contract.fileName };
  }

  // ===== Commercial agents (SUPER_ADMIN only) =====

  async createAgent(
    superAdminId: string,
    dto: CreateCommercialAgentDto,
    meta: RequestMeta = {},
  ): Promise<CommercialAgentDto> {
    const email = dto.email.trim().toLowerCase();
    // Platform users (tenantId null) are unique by email across the platform.
    const existing = await this.prisma.user.findFirst({ where: { tenantId: null, email } });
    if (existing) {
      throw new ConflictException({ code: 'EMAIL_TAKEN', message: 'Cet email est déjà utilisé.' });
    }
    const rounds = this.config.get<number>('bcryptRounds', 12);
    const passwordHash = await bcrypt.hash(dto.password, rounds);
    const agent = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          id: createId(),
          tenantId: null,
          email,
          passwordHash,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          role: UserRole.COMMERCIAL,
          locale: dto.locale ?? Locale.fr,
          emailVerifiedAt: new Date(), // vetted by the super-admin → no email round-trip
        },
      });
      await this.trace(tx, 'commercial.agent.created', superAdminId, meta, {
        commercialId: user.id,
        email,
      });
      return user;
    });
    return this.agentToDto(agent);
  }

  async listAgents(): Promise<CommercialAgentDto[]> {
    const agents = await this.prisma.user.findMany({
      where: { role: UserRole.COMMERCIAL, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return agents.map((a) => this.agentToDto(a));
  }

  // ===== Private =====

  private async assertOrgVisible(id: string, actorId: string, role: UserRole): Promise<void> {
    const tenant = await this.prisma.tenant.findFirst({ where: { id, deletedAt: null } });
    if (!tenant) throw new NotFoundException({ code: 'ORGANIZATION_NOT_FOUND' });
    if (role === UserRole.SUPER_ADMIN) return;
    const owned = await this.prisma.contract.findFirst({
      where: { tenantId: id, createdById: actorId },
    });
    if (!owned) {
      throw new ForbiddenException({ code: 'ORGANIZATION_NOT_OWNED' });
    }
  }

  private async buildSummary(tenantId: string): Promise<OrganizationSummaryDto> {
    const t = await this.prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    const contractsCount = await this.prisma.contract.count({ where: { tenantId } });
    const inviteStatus = await this.derivedInviteStatus(tenantId);
    return {
      id: t.id,
      name: t.name,
      slug: t.slug,
      type: t.type,
      locale: t.locale,
      status: t.status,
      onboardingCompleted: t.onboardingCompletedAt !== null,
      createdAt: t.createdAt.toISOString(),
      inviteStatus,
      contractsCount,
    };
  }

  private async derivedInviteStatus(
    tenantId: string,
  ): Promise<'pending' | 'consumed' | 'expired' | null> {
    const latest = await this.prisma.inviteToken.findFirst({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
    if (!latest) return null;
    if (latest.consumedAt) return 'consumed';
    if (latest.expiresAt.getTime() < Date.now()) return 'expired';
    return 'pending';
  }

  private contractToDto(c: Contract): ContractSummaryDto {
    return {
      id: c.id,
      reference: c.reference,
      fileName: c.fileName,
      signedAt: c.signedAt.toISOString(),
      startDate: c.startDate.toISOString(),
      endDate: c.endDate?.toISOString() ?? null,
      notes: c.notes,
      createdAt: c.createdAt.toISOString(),
    };
  }

  private agentToDto(u: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    createdAt: Date;
    lastLoginAt: Date | null;
  }): CommercialAgentDto {
    return {
      id: u.id,
      email: u.email,
      firstName: u.firstName,
      lastName: u.lastName,
      createdAt: u.createdAt.toISOString(),
      lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
    };
  }

  private trace(
    tx: Prisma.TransactionClient,
    action: string,
    userId: string,
    meta: RequestMeta,
    metadata: Prisma.InputJsonObject,
  ): Promise<void> {
    return this.auditTrail.record(
      { action, resource: 'commercial', metadata },
      { id: userId, tenantId: null },
      meta,
      tx,
    );
  }
}
